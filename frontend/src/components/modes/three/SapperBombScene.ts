import * as THREE from 'three';
import type { BombHardwareState, SapperModuleChallenge } from '../../../engine/modeActions';
import type { ThreeStageContext } from './ThreeStage';

export interface SapperBombHandle {
  markWireCut: (wireIndex: number, success: boolean) => void;
  setSwitches: (bits: [boolean, boolean, boolean, boolean]) => void;
  setOutcome: (success: boolean) => void;
}

interface WireMeshEntry {
  index: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  wholeMesh: THREE.Mesh;
  cutLeftMesh: THREE.Mesh;
  cutRightMesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  cut: boolean;
}

interface SwitchMeshEntry {
  index: number;
  leverPivot: THREE.Group;
  hitMesh: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
  on: boolean;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function drawSerialPlate(
  ctx: CanvasRenderingContext2D,
  bomb: BombHardwareState,
): void {
  ctx.fillStyle = '#1e2430';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 180);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText('SERIAL NO.', 26, 48);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px "JetBrains Mono", monospace';
  ctx.fillText(bomb.serialNumber, 26, 108);

  ctx.fillStyle = '#f5b73b';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.fillText(`IND: ${bomb.indicator} · BAT: ${bomb.batteries}`, 26, 158);
}

function drawLedDisplay(
  ctx: CanvasRenderingContext2D,
  mode: 'wires' | 'switches',
  bomb: BombHardwareState,
  currentVoltage: number,
  targetVoltage: number,
  outcome: 'idle' | 'ok' | 'fail',
): void {
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = outcome === 'ok' ? '#34d399' : outcome === 'fail' ? '#f87171' : '#ef4444';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 180);

  ctx.fillStyle = outcome === 'ok' ? '#34d399' : '#ef4444';
  ctx.textAlign = 'center';
  if (mode === 'wires') {
    const mins = Math.floor(bomb.bombTimerSec / 60);
    const secs = String(bomb.bombTimerSec % 60).padStart(2, '0');
    ctx.font = 'bold 78px "JetBrains Mono", monospace';
    ctx.fillText(`${String(mins).padStart(2, '0')}:${secs}`, 256, 118);
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(`STRIKES: ${bomb.strikes}/${bomb.maxStrikes}`, 256, 162);
  } else {
    ctx.font = 'bold 54px "JetBrains Mono", monospace';
    ctx.fillText(`${currentVoltage}V / ${targetVoltage}V`, 256, 108);
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillStyle = currentVoltage === targetVoltage ? '#6ee7b7' : '#fca5a5';
    ctx.fillText('BUS VOLTAGE TARGET', 256, 158);
  }
  ctx.textAlign = 'start';
}

export function mountSapperBombScene(
  stage: ThreeStageContext,
  bombState: BombHardwareState,
  challenge: SapperModuleChallenge,
  callbacks: {
    onCutWire: (index: number) => void;
    onToggleSwitch: (index: number) => void;
  },
): SapperBombHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#0c0f15');
  scene.fog = new THREE.Fog('#0c0f15', 5, 12);

  camera.fov = 38;
  camera.updateProjectionMatrix();
  const baseCamPos = new THREE.Vector3(0, 2.05, 2.15);
  camera.position.copy(baseCamPos);
  camera.lookAt(0, 0.05, 0);

  // Workbench lighting
  scene.add(new THREE.AmbientLight('#94a3b8', 0.85));

  const overheadLight = new THREE.DirectionalLight('#f8fafc', 1.55);
  overheadLight.position.set(1.8, 3.8, 2.0);
  overheadLight.castShadow = true;
  scene.add(overheadLight);

  const alarmLight = new THREE.PointLight('#ef4444', 1.4, 6);
  alarmLight.position.set(0, 1.4, 0.6);
  scene.add(alarmLight);

  const rimLight = new THREE.PointLight('#6366f1', 1.1, 6);
  rimLight.position.set(-2.2, 1.2, -1.4);
  scene.add(rimLight);

  // Workbench surface
  const bench = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshStandardMaterial({ color: '#141821', roughness: 0.85, metalness: 0.12 }),
  );
  bench.rotation.x = -Math.PI / 2;
  bench.receiveShadow = true;
  scene.add(bench);

  // Tactical Bomb Briefcase
  const caseGroup = new THREE.Group();
  scene.add(caseGroup);

  const caseMat = new THREE.MeshStandardMaterial({
    color: '#252b38',
    roughness: 0.52,
    metalness: 0.45,
  });

  const bottomCase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.24, 1.65), caseMat);
  bottomCase.position.set(0, 0.12, 0);
  bottomCase.castShadow = true;
  bottomCase.receiveShadow = true;
  caseGroup.add(bottomCase);

  // Inner recessed panel
  const innerPlate = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 0.04, 1.44),
    new THREE.MeshStandardMaterial({ color: '#171b24', roughness: 0.6, metalness: 0.35 }),
  );
  innerPlate.position.set(0, 0.24, 0);
  caseGroup.add(innerPlate);

  // Hinged case lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.24, -0.82);
  lidPivot.rotation.x = Math.PI * 0.48;
  caseGroup.add(lidPivot);

  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.62, 0.08), caseMat);
  lidMesh.position.set(0, 0.81, 0);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);

  // Serial Plate (top-left on inner bomb face)
  const serialCanvas = document.createElement('canvas');
  serialCanvas.width = 512;
  serialCanvas.height = 192;
  const serialCtx = serialCanvas.getContext('2d');
  if (serialCtx) drawSerialPlate(serialCtx, bombState);
  const serialTex = new THREE.CanvasTexture(serialCanvas);
  serialTex.colorSpace = THREE.SRGBColorSpace;
  const serialMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.32),
    new THREE.MeshBasicMaterial({ map: serialTex }),
  );
  serialMesh.rotation.x = -Math.PI / 2;
  serialMesh.position.set(-0.56, 0.265, -0.44);
  caseGroup.add(serialMesh);

  // LED Display (top-right on inner bomb face)
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 512;
  ledCanvas.height = 192;
  const ledCtx = ledCanvas.getContext('2d');
  const ledTex = new THREE.CanvasTexture(ledCanvas);
  ledTex.colorSpace = THREE.SRGBColorSpace;
  const ledMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.32),
    new THREE.MeshBasicMaterial({ map: ledTex }),
  );
  ledMesh.rotation.x = -Math.PI / 2;
  ledMesh.position.set(0.56, 0.265, -0.44);
  caseGroup.add(ledMesh);

  // AA Batteries on side
  const batBodyMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.4, roughness: 0.35 });
  const batCapMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.2 });
  for (let b = 0; b < bombState.batteries; b++) {
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 14), batBodyMat);
    bat.rotation.z = Math.PI / 2;
    bat.position.set(-0.78 + b * 0.3, 0.29, 0.56);
    caseGroup.add(bat);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), batCapMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(-0.65 + b * 0.3, 0.29, 0.56);
    caseGroup.add(cap);
  }

  let outcome: 'idle' | 'ok' | 'fail' = 'idle';
  let currentBits: [boolean, boolean, boolean, boolean] = [false, false, false, false];
  const targetVoltage = challenge.kind === 'switches' ? challenge.targetVoltage : 0;

  const refreshLed = () => {
    if (!ledCtx) return;
    const voltage =
      challenge.kind === 'switches'
        ? challenge.weights.reduce((sum, w, idx) => sum + (currentBits[idx] ? w : 0), 0)
        : 0;
    drawLedDisplay(ledCtx, challenge.kind, bombState, voltage, targetVoltage, outcome);
    ledTex.needsUpdate = true;
  };
  refreshLed();

  const wireEntries: WireMeshEntry[] = [];
  const switchEntries: SwitchMeshEntry[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];
  const sparks: SparkParticle[] = [];
  const sparkGeo = new THREE.SphereGeometry(0.018, 6, 6);

  const spawnSparks = (origin: THREE.Vector3, colorHex: string) => {
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.copy(origin);
      scene.add(m);
      sparks.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.2,
          1.2 + Math.random() * 1.8,
          (Math.random() - 0.5) * 2.2,
        ),
        life: 0.45 + Math.random() * 0.25,
      });
    }
  };

  if (challenge.kind === 'wires') {
    const postMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
    const count = challenge.wires.length;
    for (let i = 0; i < count; i++) {
      const wire = challenge.wires[i];
      const z = -0.14 + i * (0.58 / Math.max(1, count - 1));
      const group = new THREE.Group();
      caseGroup.add(group);

      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 12), postMat);
      postL.position.set(-0.85, 0.28, z);
      group.add(postL);

      const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 12), postMat);
      postR.position.set(0.85, 0.28, z);
      group.add(postR);

      const curveWhole = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.85, 0.305, z),
        new THREE.Vector3(-0.35, 0.36 + (i % 2) * 0.03, z + 0.02),
        new THREE.Vector3(0.35, 0.36 + ((i + 1) % 2) * 0.03, z - 0.02),
        new THREE.Vector3(0.85, 0.305, z),
      ]);
      const mat = new THREE.MeshStandardMaterial({
        color: wire.hex,
        roughness: 0.35,
        metalness: 0.12,
        emissive: wire.hex,
        emissiveIntensity: 0.08,
      });
      const wholeMesh = new THREE.Mesh(new THREE.TubeGeometry(curveWhole, 24, 0.022, 10, false), mat);
      wholeMesh.castShadow = true;
      group.add(wholeMesh);

      const cutLeft = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.85, 0.305, z),
            new THREE.Vector3(-0.45, 0.35, z + 0.02),
            new THREE.Vector3(-0.14, 0.29, z + 0.05),
          ]),
          14,
          0.022,
          10,
          false,
        ),
        mat,
      );
      cutLeft.visible = false;
      group.add(cutLeft);

      const cutRight = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.14, 0.29, z - 0.05),
            new THREE.Vector3(0.45, 0.35, z - 0.02),
            new THREE.Vector3(0.85, 0.305, z),
          ]),
          14,
          0.022,
          10,
          false,
        ),
        mat,
      );
      cutRight.visible = false;
      group.add(cutRight);

      // Generous invisible hit cylinder for easy clicking
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.78, 0.14, 0.11),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(0, 0.34, z);
      hitMesh.userData = { wireIndex: i };
      group.add(hitMesh);
      interactiveMeshes.push(hitMesh);

      wireEntries.push({
        index: i,
        group,
        hitMesh,
        wholeMesh,
        cutLeftMesh: cutLeft,
        cutRightMesh: cutRight,
        mat,
        cut: false,
      });
    }
  } else {
    const housingMat = new THREE.MeshStandardMaterial({ color: '#2e3648', metalness: 0.65, roughness: 0.3 });
    const leverMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.85, roughness: 0.2 });

    for (let i = 0; i < 4; i++) {
      const x = -0.66 + i * 0.44;
      const z = 0.16;

      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.38), housingMat);
      socket.position.set(x, 0.27, z);
      caseGroup.add(socket);

      const ledMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: '#34d399',
        emissiveIntensity: 0,
      });
      const ledBulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), ledMat);
      ledBulb.position.set(x, 0.31, z - 0.13);
      caseGroup.add(ledBulb);

      const leverPivot = new THREE.Group();
      leverPivot.position.set(x, 0.3, z + 0.04);
      leverPivot.rotation.x = 0.5;
      caseGroup.add(leverPivot);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.18, 12), leverMat);
      shaft.position.set(0, 0.09, 0);
      leverPivot.add(shaft);

      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 12), leverMat);
      knob.position.set(0, 0.18, 0);
      leverPivot.add(knob);

      // Etched label on panel (+8V, +4V, +2V, +1V)
      const lblCanvas = document.createElement('canvas');
      lblCanvas.width = 128;
      lblCanvas.height = 64;
      const lctx = lblCanvas.getContext('2d');
      if (lctx) {
        lctx.fillStyle = '#171b24';
        lctx.fillRect(0, 0, 128, 64);
        lctx.fillStyle = '#f5b73b';
        lctx.font = 'bold 34px "JetBrains Mono", monospace';
        lctx.textAlign = 'center';
        lctx.fillText(challenge.labels[i], 64, 44);
      }
      const lblTex = new THREE.CanvasTexture(lblCanvas);
      lblTex.colorSpace = THREE.SRGBColorSpace;
      const lblMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.12),
        new THREE.MeshBasicMaterial({ map: lblTex }),
      );
      lblMesh.rotation.x = -Math.PI / 2;
      lblMesh.position.set(x, 0.265, z + 0.27);
      caseGroup.add(lblMesh);

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.28, 0.42),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(x, 0.38, z);
      hitMesh.userData = { switchIndex: i };
      caseGroup.add(hitMesh);
      interactiveMeshes.push(hitMesh);

      switchEntries.push({
        index: i,
        leverPivot,
        hitMesh,
        ledMat,
        on: false,
      });
    }
  }

  let openAnim = 0;
  let hoverIdx = -1;
  let targetCamOffsetX = 0;
  let targetCamOffsetY = 0;

  setOnPointerMove(({ ndc, raycaster }) => {
    targetCamOffsetX = ndc.x * 0.18;
    targetCamOffsetY = ndc.y * 0.1;

    if (outcome !== 'idle') {
      setCursor('default');
      return;
    }
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData as { wireIndex?: number; switchIndex?: number };
      hoverIdx = data.wireIndex ?? data.switchIndex ?? -1;
      setCursor('pointer');
    } else {
      hoverIdx = -1;
      setCursor('default');
    }
  });

  setOnPointerClick(({ raycaster }) => {
    if (outcome !== 'idle') return;
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length === 0) return;
    const data = hits[0].object.userData as { wireIndex?: number; switchIndex?: number };
    if (typeof data.wireIndex === 'number') {
      callbacks.onCutWire(data.wireIndex);
    } else if (typeof data.switchIndex === 'number') {
      callbacks.onToggleSwitch(data.switchIndex);
    }
  });

  setOnFrame((dt, elapsed) => {
    if (openAnim < 1) {
      openAnim = Math.min(1, openAnim + dt / 0.8);
      const k = easeOutCubic(openAnim);
      lidPivot.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.48, -1.78, k);
    }

    // Subtle inspectable parallax
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, baseCamPos.x + targetCamOffsetX, dt * 6);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, baseCamPos.y + targetCamOffsetY, dt * 6);
    camera.lookAt(0, 0.12, 0.04);

    // Alarm pulse
    if (outcome === 'fail') {
      alarmLight.color.set('#ef4444');
      alarmLight.intensity = 1.6 + Math.sin(elapsed * 18) * 1.4;
    } else if (outcome === 'ok') {
      alarmLight.color.set('#34d399');
      alarmLight.intensity = 1.8;
    } else {
      alarmLight.intensity = 0.75 + Math.sin(elapsed * 4) * 0.35;
    }

    // Highlight hovered wire
    for (const w of wireEntries) {
      const hovered = !w.cut && hoverIdx === w.index && outcome === 'idle';
      w.mat.emissiveIntensity = hovered ? 0.55 : 0.08;
      w.group.position.y = hovered ? 0.025 : 0;
    }

    // Animate switch levers
    for (const sw of switchEntries) {
      const targetAngle = sw.on ? -0.52 : 0.52;
      sw.leverPivot.rotation.x = THREE.MathUtils.lerp(sw.leverPivot.rotation.x, targetAngle, dt * 14);
      sw.ledMat.emissiveIntensity = sw.on ? 1.8 : 0.0;
      sw.ledMat.color.set(sw.on ? '#34d399' : '#334155');
    }

    // Sparks physics
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        scene.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        sparks.splice(i, 1);
      } else {
        sp.vel.y -= 6.5 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
      }
    }
  });

  return {
    markWireCut: (wireIndex, success) => {
      const entry = wireEntries[wireIndex];
      if (!entry || entry.cut) return;
      entry.cut = true;
      entry.wholeMesh.visible = false;
      entry.cutLeftMesh.visible = true;
      entry.cutRightMesh.visible = true;
      const z = entry.hitMesh.position.z;
      spawnSparks(new THREE.Vector3(0, 0.36, z), success ? '#34d399' : '#f87171');
      outcome = success ? 'ok' : 'fail';
      refreshLed();
    },
    setSwitches: (bits) => {
      currentBits = [...bits];
      for (let i = 0; i < switchEntries.length; i++) {
        switchEntries[i].on = bits[i];
      }
      refreshLed();
    },
    setOutcome: (success) => {
      outcome = success ? 'ok' : 'fail';
      refreshLed();
    },
  };
}
