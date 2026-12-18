import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Local material scans. Colour uses sRGB and the other two maps are linear data. */
export function surfaceMaps(
  surface: 'metal_plate_02' | 'rock_surface' | 'fine_grained_wood',
  x = 1,
  y = 1,
) {
  const loader = new THREE.TextureLoader();
  const wood = surface === 'fine_grained_wood';
  function loadMap(name: string) {
    const texture = loader.load('/models/' + surface + '_' + name + (wood ? '_1k.jpg' : '.webp'));
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(x, y);
    if (wood) texture.rotation = Math.PI / 2;
    texture.anisotropy = 8;
    return texture;
  }
  const map = loadMap(wood ? 'col' : 'Diffuse');
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: loadMap('nor_gl'), roughnessMap: loadMap(wood ? 'rough' : 'Rough') };
}

// Soft contact at the ground plane, including under props outside the main shadow frustum.
export function contactShadow(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  round = false,
  opacity = 0.82,
) {
  const shadow = document.createElement('canvas');
  shadow.width = 512;
  shadow.height = 256;
  const ctx = shadow.getContext('2d')!;
  ctx.filter = 'blur(12px)';
  if (round) {
    ctx.beginPath();
    ctx.ellipse(256, 128, 202, 102, 0, 0, Math.PI * 2);
    ctx.fill();
  } else ctx.fillRect(46, 22, 420, 212);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.22, depth * 1.22),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadow),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(x, y, z);
  parent.add(contact);
  return contact;
}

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
 * Keep outer dimensions exact so the inset screens and legends stay above their backing.
 */
export function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.04,
  smoothness = 4,
): THREE.BufferGeometry {
  return new RoundedBoxGeometry(width, height, depth, Math.min(3, smoothness), radius);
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
