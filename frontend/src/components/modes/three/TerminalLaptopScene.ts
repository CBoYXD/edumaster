import * as THREE from 'three';
import type { TerminalSmartPuzzle } from '../../../engine/modeActions';
import type { ThreeStageContext } from './ThreeStage';

export interface TerminalLaptopHandle {
  updateScreen: (typedText: string) => void;
  pulseKey: (key: string) => void;
  setResultState: (state: { success: boolean; log: string } | null) => void;
}

interface KeycapSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseY: number;
  pressTimer: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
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
  ctx.fillStyle = '#07110d';
  ctx.fillRect(0, 0, w, h);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(16, 185, 129, 0.035)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1.5);
  }

  // Top bar
  ctx.fillStyle = '#0f231b';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(`ROOT@${puzzle.targetLayer}  //  SSH-4.2`, 28, 37);

  ctx.fillStyle = '#f5b73b';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(puzzle.syntaxHint, w - 340, 36);

  if (bootProgress < 0.72) {
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '24px "JetBrains Mono", monospace';
    ctx.fillText('[BIOS] Ініціалізація крипто-модуля...', 32, 120);
    if (bootProgress > 0.28) {
      ctx.fillText(`[NET] Підключення до ${puzzle.targetLayer}... OK`, 32, 165);
    }
    if (bootProgress > 0.5) {
      ctx.fillText('[SSH] Оболонка готова.', 32, 210);
    }
    return;
  }

  // System output lines
  let y = 112;
  ctx.font = '24px "JetBrains Mono", monospace';
  for (const line of puzzle.promptLines) {
    if (line.startsWith('$')) {
      ctx.fillStyle = '#93c5fd';
    } else if (line.includes('ALERT') || line.includes('[VULN]')) {
      ctx.fillStyle = '#f5b73b';
    } else if (line.includes('PKT:')) {
      ctx.fillStyle = '#a7f3d0';
    } else if (line.startsWith('PID') || line.startsWith('PORT')) {
      ctx.fillStyle = '#94a3b8';
    } else {
      ctx.fillStyle = '#cbd5e1';
    }
    ctx.fillText(line, 32, y);
    y += 42;
  }

  // Divider
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, h - 148);
  ctx.lineTo(w - 32, h - 148);
  ctx.stroke();

  // Live command prompt
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  const cursor = cursorOn ? '█' : ' ';
  ctx.fillText(`root@node:~$ ${typedText}${cursor}`, 32, h - 92);

  if (resultState) {
    ctx.fillStyle = resultState.success ? 'rgba(6, 78, 59, 0.9)' : 'rgba(127, 29, 29, 0.9)';
    ctx.fillRect(28, h - 72, w - 56, 52);
    ctx.strokeStyle = resultState.success ? '#34d399' : '#f87171';
    ctx.strokeRect(28, h - 72, w - 56, 52);
    ctx.fillStyle = resultState.success ? '#d1fae5' : '#fee2e2';
    ctx.font = 'bold 21px "JetBrains Mono", monospace';
    ctx.fillText(resultState.log.slice(0, 62), 44, h - 39);
  }
}

export function mountTerminalLaptopScene(
  stage: ThreeStageContext,
  puzzle: TerminalSmartPuzzle,
): TerminalLaptopHandle {
  const { scene, camera, setOnFrame } = stage;
  scene.background = new THREE.Color('#0b0f17');
  scene.fog = new THREE.Fog('#0b0f17', 4.5, 11);

  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(1.35, 1.45, 2.35);
  camera.lookAt(0, 0.35, -0.1);

  // Studio lighting
  const ambient = new THREE.AmbientLight('#b8c7e8', 0.85);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#f8fafc', 1.5);
  keyLight.position.set(2.4, 3.6, 2.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#6366f1', 2.2, 6);
  rimLight.position.set(-2.0, 1.4, -1.2);
  scene.add(rimLight);

  const screenLight = new THREE.PointLight('#10b981', 0.9, 2.6);
  screenLight.position.set(0, 0.65, 0.15);
  scene.add(screenLight);

  // Matte desk + subtle grid overlay
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshStandardMaterial({ color: '#111622', roughness: 0.86, metalness: 0.1 }),
  );
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);

  const deskGrid = new THREE.GridHelper(10, 24, '#24304a', '#192133');
  deskGrid.position.y = 0.002;
  scene.add(deskGrid);

  // Laptop root group
  const laptop = new THREE.Group();
  scene.add(laptop);

  const chassisMat = new THREE.MeshStandardMaterial({
    color: '#2b3244',
    metalness: 0.72,
    roughness: 0.28,
  });

  // Base chassis
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.075, 1.32), chassisMat);
  base.position.set(0, 0.038, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  laptop.add(base);

  // Keyboard well
  const kbWell = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.015, 0.62),
    new THREE.MeshStandardMaterial({ color: '#11151f', roughness: 0.7, metalness: 0.2 }),
  );
  kbWell.position.set(0, 0.076, -0.18);
  laptop.add(kbWell);

  // Trackpad
  const trackpad = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.008, 0.38),
    new THREE.MeshStandardMaterial({ color: '#202636', roughness: 0.35, metalness: 0.55 }),
  );
  trackpad.position.set(0, 0.077, 0.38);
  laptop.add(trackpad);

  // Power LED
  const powerLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 12, 12),
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#34d399',
      emissiveIntensity: 1.5,
    }),
  );
  powerLed.position.set(-0.84, 0.08, -0.56);
  laptop.add(powerLed);

  // 3D Physical Keyboard Keycaps (4 rows x 11 cols + Spacebar)
  const keys: KeycapSlot[] = [];
  const rows = 4;
  const cols = 11;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isSpace = r === 3 && c >= 3 && c <= 7;
      if (isSpace && c !== 5) continue;
      const width = isSpace ? 0.68 : 0.12;
      const mat = new THREE.MeshStandardMaterial({
        color: '#1b2130',
        roughness: 0.45,
        metalness: 0.2,
        emissive: '#4f46e5',
        emissiveIntensity: 0.14,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.022, 0.105), mat);
      const x = (c - (cols - 1) / 2) * 0.142;
      const z = -0.39 + r * 0.135;
      const baseY = 0.088;
      mesh.position.set(x, baseY, z);
      laptop.add(mesh);
      keys.push({ mesh, mat, baseY, pressTimer: 0 });
    }
  }

  // Hinged 3D Lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.074, -0.65);
  // Start closed, then open smoothly
  lidPivot.rotation.x = Math.PI * 0.49;
  laptop.add(lidPivot);

  const lidShell = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.24, 0.045), chassisMat);
  lidShell.position.set(0, 0.62, 0);
  lidShell.castShadow = true;
  lidPivot.add(lidShell);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 1.16, 0.015),
    new THREE.MeshStandardMaterial({ color: '#090c12', roughness: 0.45, metalness: 0.3 }),
  );
  bezel.position.set(0, 0.62, 0.021);
  lidPivot.add(bezel);

  // Live LCD Screen Texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024;
  screenCanvas.height = 640;
  const screenCtx = screenCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.minFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 1.07), screenMat);
  screenMesh.position.set(0, 0.625, 0.031);
  lidPivot.add(screenMesh);

  let typedText = '';
  let resultState: { success: boolean; log: string } | null = null;
  let openAnim = 0;
  let screenDirty = true;
  let lastCursorOn = true;

  const redraw = (bootProgress: number, cursorOn: boolean) => {
    if (!screenCtx) return;
    drawTerminalScreen(
      screenCtx,
      screenCanvas.width,
      screenCanvas.height,
      puzzle,
      typedText,
      bootProgress,
      cursorOn,
      resultState,
    );
    screenTex.needsUpdate = true;
    screenDirty = false;
  };

  redraw(0, true);

  setOnFrame((dt, elapsed) => {
    // 1. Open lid & dolly camera
    if (openAnim < 1) {
      openAnim = Math.min(1, openAnim + dt / 0.95);
      const k = easeOutCubic(openAnim);
      lidPivot.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.49, -0.22, k);
      camera.position.set(
        THREE.MathUtils.lerp(1.35, 0, k),
        THREE.MathUtils.lerp(1.45, 0.98, k),
        THREE.MathUtils.lerp(2.35, 1.68, k),
      );
      camera.lookAt(0, THREE.MathUtils.lerp(0.28, 0.56, k), -0.32);
      screenLight.intensity = 0.25 + k * 0.85;
      screenDirty = true;
    }

    // 2. Animate keycaps returning
    for (const slot of keys) {
      if (slot.pressTimer > 0) {
        slot.pressTimer = Math.max(0, slot.pressTimer - dt);
        const depth = (slot.pressTimer / 0.14) * 0.018;
        slot.mesh.position.y = slot.baseY - depth;
        slot.mat.emissive.set(slot.pressTimer > 0.04 ? '#34d399' : '#4f46e5');
        slot.mat.emissiveIntensity = 0.16 + (slot.pressTimer / 0.14) * 1.4;
      } else {
        slot.mesh.position.y = slot.baseY;
        slot.mat.emissive.set('#4f46e5');
        slot.mat.emissiveIntensity = 0.14;
      }
    }

    const cursorOn = Math.floor(elapsed * 2) % 2 === 0;
    if (cursorOn !== lastCursorOn) {
      lastCursorOn = cursorOn;
      screenDirty = true;
    }

    if (screenDirty) {
      redraw(openAnim, cursorOn);
    }
  });

  return {
    updateScreen: (nextText: string) => {
      typedText = nextText;
      screenDirty = true;
    },
    pulseKey: (key: string) => {
      if (!keys.length) return;
      let idx = 0;
      if (key === ' ') {
        idx = keys.length - 4;
      } else if (key === 'Enter') {
        idx = keys.length - 1;
      } else {
        let hash = 0;
        for (let i = 0; i < key.length; i++) {
          hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
        }
        idx = hash % keys.length;
      }
      keys[idx].pressTimer = 0.14;
    },
    setResultState: (state) => {
      resultState = state;
      screenLight.color.set(state?.success ? '#34d399' : '#f87171');
      screenDirty = true;
    },
  };
}
