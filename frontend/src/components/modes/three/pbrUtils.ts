import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Installs a studio IBL environment map via PMREM + RoomEnvironment so
 * metallic, anodized, and transmissive PBR materials have realistic reflections.
 */
export function installStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): { dispose: () => void } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmrem.dispose();

  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.85;

  return {
    dispose: () => {
      if (scene.environment === envTarget.texture) {
        scene.environment = null;
      }
      envTarget.dispose();
    },
  };
}

/**
 * Creates a smoothly chamfered box centered at origin via beveled ExtrudeGeometry.
 */
export function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.04,
  smoothness = 4,
): THREE.BufferGeometry {
  const r = Math.min(radius, width * 0.42, height * 0.42, depth * 0.42);
  if (r <= 0.0005) {
    return new THREE.BoxGeometry(width, height, depth);
  }
  const innerW = Math.max(0.001, width - r * 2);
  const innerH = Math.max(0.001, height - r * 2);
  const innerD = Math.max(0.001, depth - r * 2);

  const shape = new THREE.Shape();
  const hw = innerW / 2;
  const hh = innerH / 2;
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelSegments: smoothness,
    steps: 1,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: smoothness * 2,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function makeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG for procedural texture noise. */
function hashNoise(seed: number): () => number {
  let s = seed | 0 || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/**
 * Generates dark oiled walnut wood diffuse, bump, and roughness textures.
 */
export function createWalnutWoodTextures(repeatX = 2, repeatY = 2): PBRTextureSet {
  const size = 512;
  const [diffCanvas, dCtx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);
  const [roughCanvas, rCtx] = makeCanvas(size, size);
  const rand = hashNoise(7731);

  if (dCtx && bCtx && rCtx) {
    dCtx.fillStyle = '#3b2416';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#a8a8a8';
    rCtx.fillRect(0, 0, size, size);

    // Subtle plank seams
    for (let p = 1; p < 4; p++) {
      const y = (size / 4) * p;
      dCtx.fillStyle = 'rgba(18, 9, 4, 0.55)';
      dCtx.fillRect(0, y - 1, size, 2);
      bCtx.fillStyle = '#303030';
      bCtx.fillRect(0, y - 1, size, 2);
    }

    // Organic wood grain fibers
    for (let i = 0; i < 420; i++) {
      const yBase = rand() * size;
      const amp = 2 + rand() * 8;
      const freq = 0.012 + rand() * 0.02;
      const dark = rand() > 0.35;
      const alpha = 0.08 + rand() * 0.16;

      dCtx.strokeStyle = dark
        ? `rgba(24, 13, 7, ${alpha.toFixed(2)})`
        : `rgba(116, 74, 44, ${(alpha * 0.7).toFixed(2)})`;
      dCtx.lineWidth = 0.8 + rand() * 2.2;
      dCtx.beginPath();

      bCtx.strokeStyle = dark ? 'rgba(65,65,65,0.22)' : 'rgba(175,175,175,0.18)';
      bCtx.lineWidth = dCtx.lineWidth;
      bCtx.beginPath();

      rCtx.strokeStyle = dark ? 'rgba(210,210,210,0.2)' : 'rgba(130,130,130,0.2)';
      rCtx.lineWidth = dCtx.lineWidth;
      rCtx.beginPath();

      for (let x = 0; x <= size; x += 16) {
        const y = yBase + Math.sin(x * freq + i) * amp;
        if (x === 0) {
          dCtx.moveTo(x, y);
          bCtx.moveTo(x, y);
          rCtx.moveTo(x, y);
        } else {
          dCtx.lineTo(x, y);
          bCtx.lineTo(x, y);
          rCtx.lineTo(x, y);
        }
      }
      dCtx.stroke();
      bCtx.stroke();
      rCtx.stroke();
    }

    // Fine pore flecks
    for (let i = 0; i < 1600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 4 + rand() * 14;
      dCtx.fillStyle = 'rgba(18, 9, 5, 0.2)';
      dCtx.fillRect(x, y, w, 1);
      bCtx.fillStyle = 'rgba(55, 55, 55, 0.35)';
      bCtx.fillRect(x, y, w, 1);
    }
  }

  const map = makeTexture(diffCanvas, repeatX, repeatY, true);
  const bumpMap = makeTexture(bumpCanvas, repeatX, repeatY, false);
  const roughnessMap = makeTexture(roughCanvas, repeatX, repeatY, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates anisotropic brushed metal textures for space-gray aluminum, steel, or brass.
 */
export function createBrushedMetalTextures(
  baseHex = '#374151',
  repeatX = 1,
  repeatY = 1,
): PBRTextureSet {
  const size = 256;
  const [diffCanvas, dCtx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);
  const [roughCanvas, rCtx] = makeCanvas(size, size);
  const rand = hashNoise(4242);

  if (dCtx && bCtx && rCtx) {
    dCtx.fillStyle = baseHex;
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#5c5c5c';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const y = rand() * size;
      const light = rand() > 0.5;
      dCtx.fillStyle = light ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      dCtx.fillRect(0, y, size, 1);
      bCtx.fillStyle = light ? 'rgba(200,200,200,0.12)' : 'rgba(60,60,60,0.12)';
      bCtx.fillRect(0, y, size, 1);
      rCtx.fillStyle = light ? 'rgba(72,72,72,0.2)' : 'rgba(116,116,116,0.2)';
      rCtx.fillRect(0, y, size, 1);
    }
  }

  const map = makeTexture(diffCanvas, repeatX, repeatY, true);
  const bumpMap = makeTexture(bumpCanvas, repeatX, repeatY, false);
  const roughnessMap = makeTexture(roughCanvas, repeatX, repeatY, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates warm natural cork textures for detective boards.
 */
export function createCorkTextures(): PBRTextureSet {
  const size = 256;
  const [diffCanvas, dCtx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);
  const [roughCanvas, rCtx] = makeCanvas(size, size);
  const rand = hashNoise(9182);

  if (dCtx && bCtx && rCtx) {
    dCtx.fillStyle = '#9c6e44';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d8d8d8';
    rCtx.fillRect(0, 0, size, size);

    const shades = ['#b58658', '#865a34', '#c29464', '#6f4827'];
    for (let i = 0; i < 4800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * 3.5;
      dCtx.fillStyle = shades[Math.floor(rand() * shades.length)];
      dCtx.globalAlpha = 0.25 + rand() * 0.45;
      dCtx.fillRect(x, y, r, r);

      const g = Math.floor(80 + rand() * 120);
      bCtx.fillStyle = `rgb(${g},${g},${g})`;
      bCtx.fillRect(x, y, r, r);
    }
    dCtx.globalAlpha = 1;
  }

  const map = makeTexture(diffCanvas, 3, 2, true);
  const bumpMap = makeTexture(bumpCanvas, 3, 2, false);
  const roughnessMap = makeTexture(roughCanvas, 3, 2, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates chiseled basalt stone masonry textures for treasure vaults.
 */
export function createStoneTextures(repeatX = 3, repeatY = 2): PBRTextureSet {
  const size = 256;
  const [diffCanvas, dCtx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);
  const [roughCanvas, rCtx] = makeCanvas(size, size);
  const rand = hashNoise(3301);

  if (dCtx && bCtx && rCtx) {
    dCtx.fillStyle = '#292524';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#505050';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#d4d4d4';
    rCtx.fillRect(0, 0, size, size);

    const rows = 4;
    const cols = 3;
    const rh = size / rows;
    const cw = size / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + 3;
        const y = r * rh + 3;
        const w = cw - 6;
        const h = rh - 6;
        const v = 42 + Math.floor(rand() * 20);
        dCtx.fillStyle = `rgb(${v + 4}, ${v}, ${v - 4})`;
        dCtx.fillRect(x, y, w, h);

        bCtx.fillStyle = `rgb(${135 + Math.floor(rand() * 40)},150,150)`;
        bCtx.fillRect(x, y, w, h);
      }
    }

    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
      dCtx.fillRect(x, y, 2, 2);
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(210,210,210,0.2)' : 'rgba(60,60,60,0.25)';
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  const map = makeTexture(diffCanvas, repeatX, repeatY, true);
  const bumpMap = makeTexture(bumpCanvas, repeatX, repeatY, false);
  const roughnessMap = makeTexture(roughCanvas, repeatX, repeatY, false);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates an illuminated skyscraper glass facade texture for Tower 3D blocks.
 */
export function createSkyscraperWindowTexture(accentHex: string, seed = 1): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  const rand = hashNoise(seed * 7919);

  if (ctx) {
    // Structural steel base
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 128);

    // Top/bottom floor slab trim
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 118, 512, 10);

    // Glowing architectural accent band
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, 10, 512, 5);
    ctx.globalAlpha = 1;

    // 16 curtain-wall office windows
    const count = 16;
    const pad = 4;
    const slotW = 512 / count;
    for (let i = 0; i < count; i++) {
      const wx = i * slotW + pad;
      const wy = 20;
      const ww = slotW - pad * 2;
      const wh = 90;
      const lit = rand() > 0.35;

      if (lit) {
        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        const warm = rand() > 0.35;
        grad.addColorStop(0, warm ? '#fde68a' : '#bae6fd');
        grad.addColorStop(0.55, warm ? '#f59e0b' : '#38bdf8');
        grad.addColorStop(1, '#1e293b');
        ctx.fillStyle = grad;
      } else {
        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, '#1e293b');
        ctx.fillStyle = grad;
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle diagonal glass reflection highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(wx + 2, wy + 2, ww * 0.32, wh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface FirstPersonHandRig {
  root: THREE.Group;
  homePos: THREE.Vector3;
  setTarget: (worldPos: THREE.Vector3, pressAmount?: number, fingerIdx?: number) => void;
  resetHome: () => void;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Creates a sculpted articulated 3D first-person forearm, cuffed sleeve, palm, and 5 fingers.
 */
export function createFirstPersonHand(side: 'left' | 'right'): FirstPersonHandRig {
  const dir = side === 'left' ? -1 : 1;
  const root = new THREE.Group();
  const homePos = new THREE.Vector3(dir * 0.56, 0.19, 0.86);
  root.position.copy(homePos);

  const skinMat = new THREE.MeshStandardMaterial({
    color: '#d8a488',
    roughness: 0.62,
    metalness: 0.02,
  });
  const nailMat = new THREE.MeshStandardMaterial({
    color: '#f2d8ca',
    roughness: 0.35,
    metalness: 0.04,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: '#1f2937',
    roughness: 0.88,
    metalness: 0.02,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.92,
    metalness: 0.02,
  });

  const handGroup = new THREE.Group();
  handGroup.rotation.y = dir * -0.14;
  root.add(handGroup);

  // Palm sculpted as rounded box
  const palmGeo = createRoundedBoxGeometry(0.26, 0.068, 0.30, 0.024, 3);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.castShadow = true;
  palm.receiveShadow = true;
  handGroup.add(palm);

  // Wrist & ribbed cuff + sleeve extending cleanly toward the seated camera (+Z)
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.16, 16), skinMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(dir * 0.01, -0.008, 0.21);
  wrist.castShadow = true;
  handGroup.add(wrist);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.12, 18), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(dir * 0.02, -0.015, 0.32);
  cuff.castShadow = true;
  handGroup.add(cuff);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.156, 0.56, 18), sleeveMat);
  sleeve.rotation.x = Math.PI / 2 + 0.06;
  sleeve.position.set(dir * 0.06, -0.045, 0.64);
  sleeve.castShadow = true;
  handGroup.add(sleeve);

  // 5 Articulated fingers: 0=thumb, 1=index, 2=middle, 3=ring, 4=pinky
  const fingerPivots: Array<{ knuckle: THREE.Group; distal: THREE.Group; restCurl: number }> = [];

  // Thumb positioned on the inner side of the palm
  const thumbKnuckle = new THREE.Group();
  thumbKnuckle.position.set(-dir * 0.125, -0.005, -0.02);
  thumbKnuckle.rotation.set(0.12, dir * 0.55, dir * 0.22);
  const thumbProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 6, 10), skinMat);
  thumbProx.rotation.x = Math.PI / 2;
  thumbProx.position.set(0, 0, -0.045);
  thumbProx.castShadow = true;
  thumbKnuckle.add(thumbProx);

  const thumbDistal = new THREE.Group();
  thumbDistal.position.set(0, 0, -0.09);
  thumbDistal.rotation.x = 0.28;
  const thumbTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.055, 6, 10), skinMat);
  thumbTip.rotation.x = Math.PI / 2;
  thumbTip.position.set(0, 0, -0.035);
  thumbTip.castShadow = true;
  thumbDistal.add(thumbTip);
  thumbKnuckle.add(thumbDistal);
  handGroup.add(thumbKnuckle);
  fingerPivots.push({ knuckle: thumbKnuckle, distal: thumbDistal, restCurl: 0.18 });

  // Index, middle, ring, pinky ordered from inner (-dir) to outer (+dir)
  const specs = [
    { xOff: -dir * 0.088, len1: 0.085, len2: 0.072, r: 0.019, rest: 0.22 },
    { xOff: -dir * 0.030, len1: 0.096, len2: 0.078, r: 0.020, rest: 0.25 },
    { xOff: dir * 0.030, len1: 0.088, len2: 0.072, r: 0.019, rest: 0.28 },
    { xOff: dir * 0.088, len1: 0.068, len2: 0.056, r: 0.016, rest: 0.30 },
  ];

  for (const sp of specs) {
    const knuckle = new THREE.Group();
    knuckle.position.set(sp.xOff, 0.008, -0.135);
    knuckle.rotation.x = sp.rest;

    const prox = new THREE.Mesh(new THREE.CapsuleGeometry(sp.r, sp.len1, 6, 10), skinMat);
    prox.rotation.x = Math.PI / 2;
    prox.position.set(0, 0, -sp.len1 * 0.52);
    prox.castShadow = true;
    knuckle.add(prox);

    const distal = new THREE.Group();
    distal.position.set(0, 0, -sp.len1);
    distal.rotation.x = 0.36;

    const mid = new THREE.Mesh(new THREE.CapsuleGeometry(sp.r * 0.88, sp.len2, 6, 10), skinMat);
    mid.rotation.x = Math.PI / 2;
    mid.position.set(0, 0, -sp.len2 * 0.52);
    mid.castShadow = true;
    distal.add(mid);

    const nail = new THREE.Mesh(new THREE.BoxGeometry(sp.r * 1.1, 0.006, 0.024), nailMat);
    nail.position.set(0, sp.r * 0.85, -sp.len2 * 0.78);
    distal.add(nail);

    knuckle.add(distal);
    handGroup.add(knuckle);
    fingerPivots.push({ knuckle, distal, restCurl: sp.rest });
  }

  const desiredPos = homePos.clone();
  const desiredCurls = fingerPivots.map((f) => f.restCurl);
  let pressStrength = 0;

  return {
    root,
    homePos,
    setTarget: (worldPos, pressAmount = 1, fingerIdx = 1) => {
      // Position the wrist so the active fingertip lands right over worldPos
      const fingerLocalZ = fingerIdx === 0 ? -0.18 : -0.29;
      desiredPos.set(
        worldPos.x - (fingerIdx === 0 ? -dir * 0.04 : 0),
        worldPos.y + 0.055 - pressAmount * 0.024,
        worldPos.z - fingerLocalZ,
      );
      pressStrength = pressAmount;
      for (let i = 0; i < fingerPivots.length; i++) {
        desiredCurls[i] =
          i === fingerIdx ? fingerPivots[i].restCurl + 0.42 * pressAmount : fingerPivots[i].restCurl;
      }
    },
    resetHome: () => {
      desiredPos.copy(homePos);
      pressStrength = 0;
      for (let i = 0; i < fingerPivots.length; i++) {
        desiredCurls[i] = fingerPivots[i].restCurl;
      }
    },
    update: (dt, elapsed) => {
      const k = 1 - Math.exp(-18 * dt);
      const swayX = Math.sin(elapsed * 1.7 + (side === 'left' ? 0 : 1.4)) * 0.008;
      const swayY = Math.cos(elapsed * 2.1 + (side === 'left' ? 0.5 : 2.1)) * 0.006;

      root.position.x = THREE.MathUtils.lerp(root.position.x, desiredPos.x + swayX, k);
      root.position.y = THREE.MathUtils.lerp(root.position.y, desiredPos.y + swayY, k);
      root.position.z = THREE.MathUtils.lerp(root.position.z, desiredPos.z, k);

      // Subtle wrist pitch down during key strike
      handGroup.rotation.x = THREE.MathUtils.lerp(handGroup.rotation.x, -0.16 * pressStrength, k);

      for (let i = 0; i < fingerPivots.length; i++) {
        const f = fingerPivots[i];
        f.knuckle.rotation.x = THREE.MathUtils.lerp(f.knuckle.rotation.x, desiredCurls[i], k * 1.25);
        f.distal.rotation.x = THREE.MathUtils.lerp(
          f.distal.rotation.x,
          0.36 + (desiredCurls[i] - f.restCurl) * 0.7,
          k * 1.25,
        );
      }
    },
  };
}
