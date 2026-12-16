import * as THREE from 'three';
import type { TerminalSmartPuzzle } from '../../../engine/modeActions';
import {
  createBrushedMetalTextures,
  createFirstPersonHand,
  createRoundedBoxGeometry,
  createWalnutWoodTextures,
} from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface TerminalLaptopHandle {
  updateScreen: (typedText: string) => void;
  pulseKey: (key: string) => void;
  setResultState: (state: { success: boolean; log: string } | null) => void;
}

export interface TerminalLaptopOptions {
  onClickScreen?: () => void;
}

interface KeycapSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseY: number;
  pressTimer: number;
  side: 'left' | 'right';
  fingerIdx: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function makeKeyLegendTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#181e28';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 120);

    if (label) {
      ctx.fillStyle = '#dbeafe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        label.length > 2
          ? 'bold 26px "JetBrains Mono", monospace'
          : 'bold 46px "JetBrains Mono", monospace';
      ctx.fillText(label, 64, 62);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function drawTerminalScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  puzzle: TerminalSmartPuzzle,
  typedText: string,
  bootProgress: number,
  cursorOn: boolean,
  resultState: { success: boolean; log: string } | null,
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#050b09');
  bg.addColorStop(1, '#091511');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle CRT/OLED pixel grid & scanlines
  ctx.fillStyle = 'rgba(16, 185, 129, 0.032)';
  for (let y = 0; y < h; y += 5) {
    ctx.fillRect(0, y, w, 1.5);
  }

  // Soft vignette frame
  ctx.strokeStyle = resultState
    ? resultState.success
      ? '#10b981'
      : '#ef4444'
    : 'rgba(16, 185, 129, 0.32)';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, w - 24, h - 24);

  if (bootProgress < 0.25) {
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.fillText('FORMULARIUM KERNEL v4.2 // WAKING DISPLAY...', 64, h / 2 - 14);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.fillRect(64, h / 2 + 22, (w - 128) * (bootProgress / 0.25), 10);
    return;
  }

  // macOS/Linux hybrid terminal chrome bar
  ctx.fillStyle = '#0d1d17';
  ctx.fillRect(18, 18, w - 36, 56);
  const dotColors = ['#ef4444', '#f59e0b', '#10b981'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = dotColors[i];
    ctx.beginPath();
    ctx.arc(54 + i * 32, 46, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#86efac';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(`root@cyber-deck:~/nodes/${puzzle.targetLayer.toLowerCase()}`, 164, 55);

  // Target Telemetry lines
  let y = 132;
  ctx.font = '25px "JetBrains Mono", monospace';
  for (const line of puzzle.promptLines) {
    ctx.fillStyle = line.startsWith('!') || line.includes('ROGUE') ? '#fca5a5' : '#a7f3d0';
    ctx.fillText(line.slice(0, 62), 54, y);
    y += 46;
  }

  // Clue strip
  y += 16;
  ctx.fillStyle = 'rgba(245, 183, 59, 0.14)';
  ctx.fillRect(46, y - 34, w - 92, 56);
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(`# ${puzzle.clueText.slice(0, 58)}`, 62, y + 4);

  // Active Command Prompt Input Box
  y = h - 220;
  ctx.fillStyle = 'rgba(5, 15, 11, 0.92)';
  ctx.fillRect(46, y, w - 92, 92);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, y, w - 92, 92);

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  const prompt = 'root@deck:~# ';
  ctx.fillText(prompt, 70, y + 57);

  const promptW = ctx.measureText(prompt).width;
  ctx.fillStyle = '#f8fafc';
  const shown = typedText.slice(-30);
  ctx.fillText(shown, 70 + promptW, y + 57);

  if (cursorOn && !resultState) {
    const typedW = ctx.measureText(shown).width;
    ctx.fillStyle = '#34d399';
    ctx.fillRect(74 + promptW + typedW, y + 26, 18, 40);
  }

  // Execution result overlay bar
  if (resultState) {
    ctx.fillStyle = resultState.success ? 'rgba(6, 78, 59, 0.94)' : 'rgba(127, 29, 29, 0.94)';
    ctx.fillRect(46, h - 108, w - 92, 72);
    ctx.fillStyle = resultState.success ? '#6ee7b7' : '#fecaca';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(resultState.log.slice(0, 62), 68, h - 63);
  } else {
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '21px "JetBrains Mono", monospace';
    ctx.fillText(`SYNTAX: ${puzzle.syntaxHint}   [ENTER — EXECUTE]`, 54, h - 54);
  }
}

export function mountTerminalLaptopScene(
  stage: ThreeStageContext,
  puzzle: TerminalSmartPuzzle,
  options?: TerminalLaptopOptions,
): TerminalLaptopHandle {
  const { scene, camera, setOnFrame, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#090b10');
  scene.fog = new THREE.Fog('#090b10', 4.5, 11);

  // Seated human first-person perspective over walnut study desk
  camera.fov = 39;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.32, 1.88);
  camera.lookAt(0, 0.44, -0.32);

  // Studio & cozy study lighting
  scene.add(new THREE.AmbientLight('#94a3b8', 0.42));
  const rimLight = new THREE.DirectionalLight('#cbd5e1', 0.85);
  rimLight.position.set(2.4, 3.6, 2.2);
  rimLight.castShadow = true;
  rimLight.shadow.mapSize.set(1024, 1024);
  rimLight.shadow.bias = -0.0004;
  scene.add(rimLight);

  // Warm architect desk lamp glow from back-left
  const lampLight = new THREE.PointLight('#fbbf24', 2.6, 5.5);
  lampLight.position.set(-1.75, 1.42, -0.85);
  lampLight.castShadow = true;
  scene.add(lampLight);

  // Dynamic OLED display glow illuminating hands & keycaps
  const screenLight = new THREE.PointLight('#10b981', 1.8, 3.6);
  screenLight.position.set(0, 0.68, -0.45);
  scene.add(screenLight);

  // Procedural walnut desk surface
  const walnut = createWalnutWoodTextures(2.4, 1.8);
  const deskMat = new THREE.MeshStandardMaterial({
    map: walnut.map,
    bumpMap: walnut.bumpMap,
    bumpScale: 0.015,
    roughnessMap: walnut.roughnessMap,
    roughness: 0.56,
    metalness: 0.04,
  });
  const desk = new THREE.Mesh(createRoundedBoxGeometry(7.2, 0.16, 4.6, 0.03, 2), deskMat);
  desk.position.set(0, -0.1, -0.15);
  desk.receiveShadow = true;
  scene.add(desk);

  // Architect desk lamp prop (left back)
  const lampMetal = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.36,
    metalness: 0.82,
  });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.04, 24), lampMetal);
  lampBase.position.set(-1.95, 0, -1.05);
  lampBase.castShadow = true;
  scene.add(lampBase);

  const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.45, 12), lampMetal);
  lampArm.position.set(-1.92, 0.7, -1.02);
  lampArm.rotation.z = -0.16;
  lampArm.rotation.x = 0.14;
  scene.add(lampArm);

  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.32, 24, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.35,
      metalness: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  lampShade.position.set(-1.75, 1.38, -0.88);
  lampShade.rotation.z = -0.58;
  lampShade.rotation.x = 0.25;
  scene.add(lampShade);

  // Coffee mug prop (right side)
  const mugGroup = new THREE.Group();
  mugGroup.position.set(1.66, 0.15, 0.22);
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.22,
    metalness: 0.04,
  });
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.125, 0.3, 24), ceramicMat);
  mugBody.castShadow = true;
  mugGroup.add(mugBody);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 10, 18, Math.PI), ceramicMat);
  mugHandle.rotation.z = -Math.PI / 2;
  mugHandle.position.set(0.13, 0.01, 0);
  mugGroup.add(mugHandle);
  const coffeeSurface = new THREE.Mesh(
    new THREE.CircleGeometry(0.122, 22),
    new THREE.MeshStandardMaterial({ color: '#1c0f08', roughness: 0.14, metalness: 0.05 }),
  );
  coffeeSurface.rotation.x = -Math.PI / 2;
  coffeeSurface.position.y = 0.125;
  mugGroup.add(coffeeSurface);
  scene.add(mugGroup);

  // Subtle coffee steam wisps
  const steamWisps: Array<{ mesh: THREE.Mesh; phase: number; mat: THREE.MeshBasicMaterial }> = [];
  for (let i = 0; i < 4; i++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), sMat);
    wisp.position.set(1.66 + (i - 1.5) * 0.02, 0.36 + i * 0.09, 0.22);
    scene.add(wisp);
    steamWisps.push({ mesh: wisp, phase: i * 1.4, mat: sMat });
  }

  // Braided USB-C cable plugged into left Thunderbolt port
  const usbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.30, 0.038, -0.25),
    new THREE.Vector3(-1.54, 0.032, -0.32),
    new THREE.Vector3(-1.82, 0.015, -0.68),
    new THREE.Vector3(-2.15, 0.01, -1.45),
  ]);
  const cableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(usbCurve, 24, 0.015, 8, false),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 }),
  );
  cableMesh.castShadow = true;
  scene.add(cableMesh);

  // Laptop root sitting slightly angled in front of seated operator
  const laptopRoot = new THREE.Group();
  laptopRoot.position.set(0, 0.005, -0.1);
  scene.add(laptopRoot);

  // Space-gray brushed aluminum unibody base
  const alumTex = createBrushedMetalTextures('#38414e', 2, 1.5);
  const aluminumMat = new THREE.MeshStandardMaterial({
    map: alumTex.map,
    bumpMap: alumTex.bumpMap,
    bumpScale: 0.005,
    roughnessMap: alumTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.85,
  });

  const baseChassis = new THREE.Mesh(
    createRoundedBoxGeometry(2.58, 0.082, 1.78, 0.03, 4),
    aluminumMat,
  );
  baseChassis.position.set(0, 0.041, 0);
  baseChassis.castShadow = true;
  baseChassis.receiveShadow = true;
  laptopRoot.add(baseChassis);

  // Recessed black keyboard deck
  const kbWell = new THREE.Mesh(
    createRoundedBoxGeometry(2.26, 0.014, 0.88, 0.012, 2),
    new THREE.MeshStandardMaterial({ color: '#090d14', roughness: 0.75, metalness: 0.18 }),
  );
  kbWell.position.set(0, 0.079, -0.22);
  laptopRoot.add(kbWell);

  // Glass Force Touch trackpad
  const trackpad = new THREE.Mesh(
    createRoundedBoxGeometry(0.92, 0.008, 0.56, 0.018, 3),
    new THREE.MeshPhysicalMaterial({
      color: '#252d3a',
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
  );
  trackpad.position.set(0, 0.081, 0.55);
  trackpad.receiveShadow = true;
  laptopRoot.add(trackpad);

  // QWERTY Keyboard with real printed keycaps and per-key hand mapping
  const keyMap = new Map<string, KeycapSlot>();
  const rowDefs = [
    { chars: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', 'BACK'], z: -0.56, finger: 2 },
    { chars: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '_', '/'], z: -0.39, finger: 1 },
    { chars: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '.', ':', 'ENTER'], z: -0.22, finger: 2 },
    { chars: ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '?', '!', '*', '='], z: -0.05, finger: 3 },
  ];

  const keyCols = 12;
  for (const row of rowDefs) {
    for (let c = 0; c < row.chars.length; c++) {
      const ch = row.chars[c];
      const isWide = ch === 'BACK' || ch === 'ENTER';
      const kx = -0.96 + (c / (keyCols - 1)) * 1.92;
      const kw = isWide ? 0.19 : 0.142;

      const legendTex = makeKeyLegendTexture(ch.length === 1 ? ch.toUpperCase() : ch);
      const kMat = new THREE.MeshStandardMaterial({
        map: legendTex,
        color: '#ffffff',
        roughness: 0.42,
        metalness: 0.12,
        emissive: '#065f46',
        emissiveIntensity: 0.25,
      });
      const kMesh = new THREE.Mesh(createRoundedBoxGeometry(kw, 0.024, 0.132, 0.008, 2), kMat);
      kMesh.position.set(kx, 0.094, row.z);
      kMesh.castShadow = true;
      laptopRoot.add(kMesh);

      const side: 'left' | 'right' = c <= 4 ? 'left' : 'right';
      const fingerIdx =
        side === 'left'
          ? c <= 1
            ? 4
            : c === 2
              ? 3
              : c === 3
                ? 2
                : 1
          : c >= 10
            ? 4
            : c === 9
              ? 3
              : c === 8
                ? 2
                : 1;

      const slot: KeycapSlot = {
        mesh: kMesh,
        mat: kMat,
        baseY: 0.094,
        pressTimer: 0,
        side,
        fingerIdx: fingerIdx || row.finger,
      };
      keyMap.set(ch, slot);
      if (ch === 'BACK') keyMap.set('backspace', slot);
      if (ch === 'ENTER') keyMap.set('enter', slot);
    }
  }

  // Spacebar
  const spaceTex = makeKeyLegendTexture('');
  const spaceMat = new THREE.MeshStandardMaterial({
    map: spaceTex,
    roughness: 0.42,
    metalness: 0.12,
    emissive: '#065f46',
    emissiveIntensity: 0.25,
  });
  const spaceMesh = new THREE.Mesh(createRoundedBoxGeometry(0.92, 0.024, 0.132, 0.01, 2), spaceMat);
  spaceMesh.position.set(0, 0.094, 0.12);
  spaceMesh.castShadow = true;
  laptopRoot.add(spaceMesh);
  keyMap.set(' ', {
    mesh: spaceMesh,
    mat: spaceMat,
    baseY: 0.094,
    pressTimer: 0,
    side: 'right',
    fingerIdx: 0,
  });

  // Hinged chamfered lid + glass-laminated OLED screen
  const hingePivot = new THREE.Group();
  hingePivot.position.set(0, 0.082, -0.88);
  hingePivot.rotation.x = Math.PI / 2; // starts shut so our right hand opens it
  laptopRoot.add(hingePivot);

  const lidBody = new THREE.Mesh(
    createRoundedBoxGeometry(2.58, 1.66, 0.046, 0.026, 4),
    aluminumMat,
  );
  lidBody.position.set(0, 0.83, -0.023);
  lidBody.castShadow = true;
  hingePivot.add(lidBody);

  // Dark glass display bezel
  const bezel = new THREE.Mesh(
    createRoundedBoxGeometry(2.48, 1.56, 0.014, 0.014, 2),
    new THREE.MeshStandardMaterial({ color: '#05070b', roughness: 0.18, metalness: 0.2 }),
  );
  bezel.position.set(0, 0.83, 0.002);
  hingePivot.add(bezel);

  // Webcam & green indicator dot
  const camDot = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 12),
    new THREE.MeshBasicMaterial({ color: '#10b981' }),
  );
  camDot.position.set(0, 1.57, 0.011);
  hingePivot.add(camDot);

  // High-DPI 1440x900 terminal screen canvas
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1440;
  screenCanvas.height = 900;
  const screenCtx = screenCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;

  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.44), screenMat);
  screenMesh.position.set(0, 0.83, 0.012);
  hingePivot.add(screenMesh);

  // Subtle glossy display lamination glass for realistic studio reflection
  const glassSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(2.44, 1.52),
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    }),
  );
  glassSheet.position.set(0, 0.83, 0.016);
  hingePivot.add(glassSheet);

  // First-person left & right articulated hands!
  const leftHand = createFirstPersonHand('left');
  const rightHand = createFirstPersonHand('right');
  scene.add(leftHand.root);
  scene.add(rightHand.root);

  let currentTyped = '';
  let resultState: { success: boolean; log: string } | null = null;
  let screenDirty = true;
  let lastCursorOn = true;
  let lastBootBucket = -1;
  let activeHandTimer: { side: 'left' | 'right'; remaining: number } | null = null;
  const tmpVec = new THREE.Vector3();

  // Click anywhere on the 3D canvas to focus command input
  setCursor('text');
  setOnPointerClick(() => {
    options?.onClickScreen?.();
  });

  setOnFrame((dt, elapsed) => {
    // Opening animation (0..1.05s): right hand reaches to lift lid smoothly open
    const openT = Math.min(1, elapsed / 1.05);
    const easedOpen = easeOutCubic(openT);
    hingePivot.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -0.24, easedOpen);

    if (openT < 0.95) {
      // Right hand holds lid lip and lifts with it
      const lidEdgeWorld = new THREE.Vector3(0.45, 0.14 + easedOpen * 1.12, -0.05 - easedOpen * 0.72);
      rightHand.setTarget(lidEdgeWorld, 0.45, 2);
      leftHand.resetHome();
    } else if (activeHandTimer) {
      activeHandTimer.remaining -= dt;
      if (activeHandTimer.remaining <= 0) {
        if (activeHandTimer.side === 'left') leftHand.resetHome();
        else rightHand.resetHome();
        activeHandTimer = null;
      }
    } else {
      leftHand.resetHome();
      rightHand.resetHome();
    }

    leftHand.update(dt, elapsed);
    rightHand.update(dt, elapsed);

    // Coffee steam rise & loop
    for (const s of steamWisps) {
      const cyc = ((elapsed * 0.42 + s.phase) % 2.4) / 2.4;
      s.mesh.position.y = 0.28 + cyc * 0.36;
      s.mesh.position.x = 1.66 + Math.sin(elapsed * 2 + s.phase) * 0.025;
      s.mat.opacity = Math.sin(cyc * Math.PI) * 0.14;
      s.mesh.scale.setScalar(0.8 + cyc * 1.1);
    }

    // Smooth keycap spring return
    for (const slot of keyMap.values()) {
      if (slot.pressTimer > 0) {
        slot.pressTimer = Math.max(0, slot.pressTimer - dt);
        const k = slot.pressTimer / 0.16;
        slot.mesh.position.y = slot.baseY - Math.sin(k * Math.PI) * 0.018;
        slot.mat.emissive.set(resultState && !resultState.success ? '#dc2626' : '#34d399');
        slot.mat.emissiveIntensity = 0.25 + k * 2.1;
      } else {
        slot.mesh.position.y = slot.baseY;
        slot.mat.emissive.set('#065f46');
        slot.mat.emissiveIntensity = 0.25;
      }
    }

    // Redraw high-DPI screen texture cleanly when state or caret changes
    const bootProgress = Math.max(0, Math.min(1, (elapsed - 0.32) / 0.52));
    const bootBucket = bootProgress >= 1 ? 10 : Math.floor(bootProgress * 10);
    const cursorOn = Math.floor(elapsed * 2) % 2 === 0;
    if (screenDirty || bootBucket !== lastBootBucket || cursorOn !== lastCursorOn) {
      lastBootBucket = bootBucket;
      lastCursorOn = cursorOn;
      screenDirty = false;
      if (screenCtx) {
        drawTerminalScreen(
          screenCtx,
          screenCanvas.width,
          screenCanvas.height,
          puzzle,
          currentTyped,
          bootProgress,
          cursorOn,
          resultState,
        );
        screenTex.needsUpdate = true;
      }
    }
  });

  return {
    updateScreen: (typedText: string) => {
      currentTyped = typedText;
      screenDirty = true;
    },
    pulseKey: (key: string) => {
      const norm = key === 'Backspace' ? 'backspace' : key === 'Enter' ? 'enter' : key.toLowerCase();
      const slot = keyMap.get(norm) ?? keyMap.get(' ');
      if (!slot) return;
      slot.pressTimer = 0.16;
      slot.mesh.getWorldPosition(tmpVec);
      if (slot.side === 'left') {
        leftHand.setTarget(tmpVec, 1, slot.fingerIdx);
        rightHand.resetHome();
      } else {
        rightHand.setTarget(tmpVec, 1, slot.fingerIdx);
        leftHand.resetHome();
      }
      activeHandTimer = { side: slot.side, remaining: 0.22 };
    },
    setResultState: (state) => {
      resultState = state;
      screenDirty = true;
      if (state) {
        screenLight.color.set(state.success ? '#10b981' : '#ef4444');
        screenLight.intensity = 2.4;
      }
    },
  };
}
