import { drawTerminalScreen } from './terminalDisplay';
import { mountTypingHands } from './TypingHands';
import { drawKeypad, type DuelPad } from './duelPad';
import { coffee, deskSurface, keyboardTrim } from './workstation';
import { nightWindow } from './nightWindow';
import { cameraRig, softLight } from './atmosphere';
import * as THREE from 'three';
import type { TerminalSmartPuzzle } from '../../../engine/modeActions';
import { createBrushedMetalTextures, createRoundedBoxGeometry } from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface TerminalLaptopHandle {
  updateScreen: (typedText: string) => void;
  pulseKey: (key: string) => void;
  setResultState: (state: { success: boolean; log: string } | null) => void;
}

export interface TerminalLaptopOptions {
  duel?: () => DuelPad;
  onClickScreen?: () => void;
  integrity?: number;
  onKey?: (key: string) => void;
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
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.02)';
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

export function mountTerminalLaptopScene(
  stage: ThreeStageContext,
  puzzle: TerminalSmartPuzzle,
  options?: TerminalLaptopOptions,
): TerminalLaptopHandle {
  const { scene, camera, setOnFrame, setOnPointerClick, setCursor } = stage;

  const room = nightWindow(scene);

  // Seated human first-person perspective over walnut study desk
  camera.fov = 37;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.6, 2.67);
  const rig = cameraRig(stage, new THREE.Vector3(0, 0.756, -0.56), 2.73, 3.66);
  stage.onDispose(rig.dispose);
  deskSurface(scene);
  const steam = coffee(scene);
  scene.environmentIntensity = 0.22;
  stage.renderer.toneMappingExposure = 1;
  const rimLight = new THREE.DirectionalLight('#82b6ff', 1.28);
  rimLight.position.set(1.2, 1.7, -2.1);
  scene.add(rimLight);
  const keyLight = new THREE.DirectionalLight('#ffd5a0', 1.45);
  keyLight.position.set(-2.65, 3.25, -0.45);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, {
    left: -2,
    right: 2,
    top: 1.7,
    bottom: -1.7,
    near: 0.1,
    far: 9,
  });
  keyLight.shadow.camera.updateProjectionMatrix();
  keyLight.shadow.normalBias = 0.004;
  keyLight.shadow.bias = -0.00022;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);
  const lampLight = new THREE.PointLight('#ffad55', 1.42, 4.3);
  lampLight.position.set(-1.59, 1.15, -0.74);
  const lampGlow = softLight('#ffae5c', 1.37, 0.94);
  scene.add(lampGlow, lampLight);
  const screenLight = new THREE.PointLight('#629dde', 1.07, 3.7);
  screenLight.position.set(0.15, 0.68, -0.62);
  scene.add(screenLight);
  const fill = new THREE.PointLight('#c6e6ff', 0.47, 3.8);
  fill.position.set(-0.25, 1.45, 0.94);
  scene.add(fill);

  // Architect desk lamp prop (left back)
  const lampMetal = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.36,
    metalness: 0.82,
  });
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.04, 24), lampMetal);
  lampBase.position.set(-1.95, 0.016, -1.05);
  lampBase.castShadow = true;
  scene.add(lampBase);

  const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.45, 16), lampMetal);
  lampArm.position.set(-1.93, 0.729, -1.11);
  lampArm.rotation.z = -0.04;
  lampArm.rotation.x = -0.082;
  scene.add(lampArm);

  const shade = new THREE.Group();
  shade.position.set(-1.71, 1.335, -0.87);
  shade.rotation.z = 0.57;
  shade.rotation.x = -0.24;
  scene.add(shade);
  const dome = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0.3, -0.135],
        [0.296, -0.114],
        [0.252, -0.08],
        [0.142, 0.095],
        [0.098, 0.137],
        [0.095, 0.172],
        [0.041, 0.183],
        [0, 0.184],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    ),
    lampMetal,
  );
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#ffefc1', toneMapped: false }),
  );
  bulb.position.y = -0.122;
  shade.add(dome, bulb);
  const diffuser = new THREE.Mesh(
    new THREE.CircleGeometry(0.288, 48),
    new THREE.MeshBasicMaterial({ color: '#ffd192', side: THREE.DoubleSide, toneMapped: false }),
  );
  diffuser.rotation.x = Math.PI / 2;
  diffuser.position.y = -0.115;
  shade.add(diffuser);
  lampGlow.position.set(-1.588, 1.15, -0.757);

  const brass = new THREE.MeshStandardMaterial({
    color: '#d5a366',
    roughness: 0.34,
    metalness: 0.91,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.007, 8, 48), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.135;
  shade.add(ring);
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.298, 32), brass);
  pivot.rotation.x = Math.PI / 2;
  pivot.position.set(-1.887, 1.453, -1.04);
  scene.add(pivot);

  // Braided USB-C cable plugged into left Thunderbolt port
  const usbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.3, 0.038, -0.25),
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
    bumpScale: 0.0008,
    roughnessMap: alumTex.roughnessMap,
    roughness: 0.75,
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
  kbWell.receiveShadow = true;
  laptopRoot.add(kbWell);
  keyboardTrim(laptopRoot);

  // Glass Force Touch trackpad
  const trackpad = new THREE.Mesh(
    createRoundedBoxGeometry(0.92, 0.008, 0.56, 0.018, 3),
    new THREE.MeshPhysicalMaterial({
      color: '#252d3a',
      roughness: 0.35,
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
    {
      chars: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '.', ':', 'ENTER'],
      z: -0.22,
      finger: 2,
    },
    { chars: ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '?', '!', '*', '='], z: -0.05, finger: 3 },
  ];

  const keyCols = 12;
  // Keep the legends on the key tops. The skirt has a separate, unprinted surface.
  const keyShapes = [0.143, 0.184].map((width) => {
    const shape = createRoundedBoxGeometry(width, 0.03, 0.134, 0.009, 2);
    const { normal, uv } = shape.attributes;
    for (let i = 0; i < normal.count; i++) if (normal.getY(i) < 0.65) uv.setXY(i, 0.02, 0.02);
    return shape;
  });
  for (const row of rowDefs) {
    for (let c = 0; c < row.chars.length; c++) {
      const ch = row.chars[c];
      const isWide = ch === 'BACK' || ch === 'ENTER';
      const kx = -0.96 + (c / (keyCols - 1)) * 1.92;

      const legendTex = makeKeyLegendTexture(ch.length === 1 ? ch.toUpperCase() : ch);
      const kMat = new THREE.MeshStandardMaterial({
        map: legendTex,
        color: '#ffffff',
        roughness: 0.62,
        metalness: 0.12,
        emissiveMap: legendTex,
        emissive: '#b4d4ff',
        emissiveIntensity: 0.25,
      });
      const kMesh = new THREE.Mesh(keyShapes[isWide ? 1 : 0], kMat);
      kMesh.position.set(kx, 0.105, row.z);
      kMesh.castShadow = kMesh.receiveShadow = true;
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
        baseY: 0.105,
        pressTimer: 0,
        side,
        fingerIdx: fingerIdx || row.finger,
      };
      const key = ch === 'BACK' ? 'Backspace' : ch === 'ENTER' ? 'Enter' : ch;
      kMesh.userData.key = key;
      keyMap.set(key, slot);
    }
  }

  // Spacebar
  const spaceTex = makeKeyLegendTexture('');
  const spaceMat = new THREE.MeshStandardMaterial({
    map: spaceTex,
    roughness: 0.62,
    metalness: 0.12,
    emissive: '#065f46',
    emissiveIntensity: 0.25,
  });
  const spaceMesh = new THREE.Mesh(createRoundedBoxGeometry(0.92, 0.024, 0.132, 0.01, 2), spaceMat);
  spaceMesh.position.set(0, 0.105, 0.12);
  spaceMesh.castShadow = spaceMesh.receiveShadow = true;
  laptopRoot.add(spaceMesh);
  spaceMesh.userData.key = ' ';
  keyMap.set(' ', {
    mesh: spaceMesh,
    mat: spaceMat,
    baseY: 0.105,
    pressTimer: 0,
    side: 'right',
    fingerIdx: 0,
  });

  // Hinged chamfered lid + glass-laminated OLED screen
  const hingePivot = new THREE.Group();
  hingePivot.position.set(0, 0.082, -0.88);
  hingePivot.rotation.x = -0.22;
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

  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  const backRim = new THREE.DirectionalLight('#7ab3fc', 0.3);
  backRim.position.set(-1, 1, -3);
  scene.add(backRim);
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.44), screenMat);
  screenMesh.position.set(0, 0.83, 0.012);
  hingePivot.add(screenMesh);

  // Subtle glossy display lamination glass for realistic studio reflection
  const glassSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(2.44, 1.52),
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.018,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    }),
  );
  glassSheet.position.set(0, 0.83, 0.016);
  hingePivot.add(glassSheet);

  const hands = mountTypingHands(stage);
  let currentTyped = '';
  let resultState: { success: boolean; log: string } | null = null;
  let screenDirty = true;
  let lastCursorOn = true;
  let lastBootBucket = -1;
  const tmpVec = new THREE.Vector3();

  let highlighted: THREE.Object3D | undefined;
  let hover = -1;
  let lastDraw = '';
  let lastPress = '';
  if (options?.duel) {
    const locate = (ray: THREE.Raycaster) => {
      const uv = ray.intersectObject(screenMesh, false)[0]?.uv;
      if (!uv || uv.x < 0.036 || uv.x > 0.964) return -1;
      const y = 1 - uv.y - 0.16;
      return y >= 0 && y < 0.8 && y % 0.2 < 0.18 ? Math.floor(y / 0.2) : -1;
    };
    stage.setOnPointerMove(({ raycaster }) => {
      hover = locate(raycaster);
      setCursor(hover >= 0 ? 'pointer' : 'default');
    });
    setOnPointerClick(({ raycaster }) => {
      const row = locate(raycaster);
      if (row >= 0) options.duel?.().pick(row);
    });
  } else {
    const caps = Array.from(keyMap.values(), (k) => k.mesh);
    const locate = (ray: THREE.Raycaster) => ray.intersectObjects(caps, false)[0]?.object;
    stage.setOnPointerMove(({ raycaster }) => {
      highlighted = locate(raycaster);
      setCursor(highlighted ? 'pointer' : 'text');
    });
    setOnPointerClick(({ raycaster }) => {
      const cap = locate(raycaster);
      if (cap) options?.onKey?.(cap.userData.key);
      else options?.onClickScreen?.();
    });
  }

  setOnFrame((dt, elapsed) => {
    rig.frame(dt, elapsed);
    room(stage.reducedMotion ? 0 : elapsed);
    steam(stage.reducedMotion ? 0 : elapsed);
    const openT = options?.duel || stage.reducedMotion ? 1 : Math.min(1, elapsed / 0.64);
    hingePivot.rotation.x = THREE.MathUtils.lerp(0.32, -0.22, easeOutCubic(openT));
    hands.update(dt, elapsed);

    // Smooth keycap spring return
    for (const slot of keyMap.values()) {
      if (slot.pressTimer > 0) {
        slot.pressTimer = Math.max(0, slot.pressTimer - dt);
        const k = slot.pressTimer / 0.23;
        slot.mesh.position.y = slot.baseY - Math.sin(k * Math.PI) * 0.018;
        slot.mat.emissive.set(resultState && !resultState.success ? '#dc2626' : '#34d399');
        slot.mat.emissiveIntensity = 0.25 + k * 2.1;
      } else {
        slot.mesh.position.y = slot.baseY;
        slot.mat.emissive.set('#9bc6ff');
        slot.mat.emissiveIntensity =
          highlighted === slot.mesh ? 1.8 : slot.mesh === spaceMesh ? 0.015 : 0.64;
      }
    }

    if (options?.duel && screenCtx) {
      const pad = options.duel();
      const signature =
        pad.roundId +
        ':' +
        hover +
        ':' +
        pad.hovered +
        ':' +
        pad.choices.map((c) => c.state).join('/');
      if (signature !== lastDraw) {
        lastDraw = signature;
        drawKeypad(screenCtx, pad, hover);
        screenTex.needsUpdate = true;
        if (pad.picked !== -1 && lastPress !== pad.roundId) {
          const key = keyMap.get(String(pad.picked + 1));
          if (key) {
            key.pressTimer = 0.23;
            hands.press(key.side, key.mesh.getWorldPosition(tmpVec), key.fingerIdx);
          }
          lastPress = pad.roundId;
        }
        screenLight.color.set(pad.choices.some((c) => c.state === 'wrong') ? '#f73a49' : '#10b981');
      }
      return;
    }
    // Redraw high-DPI screen texture cleanly when state or caret changes
    const bootProgress = stage.reducedMotion ? 1 : openT;
    const bootBucket = bootProgress >= 1 ? 10 : Math.floor(bootProgress * 10);
    const cursorOn = stage.reducedMotion || Math.floor(elapsed * 2) % 2 === 0;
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
          options?.integrity ?? 100,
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
      const norm = key.length === 1 ? key.toLowerCase() : key;
      const slot = keyMap.get(norm) ?? keyMap.get(' ');
      if (!slot) return;
      slot.pressTimer = 0.23;
      slot.mesh.getWorldPosition(tmpVec);
      hands.press(slot.side, tmpVec, slot.fingerIdx);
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
