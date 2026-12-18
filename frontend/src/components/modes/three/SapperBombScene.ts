import { digitSprite, padColor, type DuelPad } from './duelPad';
import { cameraRig, draftingMat, softLight } from './atmosphere';
import * as THREE from 'three';
import type { BombHardwareState, SapperModuleChallenge } from '../../../engine/modeActions';
import { contactShadow, createRoundedBoxGeometry, surfaceMaps } from './pbrUtils';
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
  copperLeft: THREE.Mesh;
  copperRight: THREE.Mesh;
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
  bomb: BombHardwareState,
  outcome: 'idle' | 'ok' | 'boom',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = outcome === 'ok' ? '#10b981' : outcome === 'boom' ? '#ef4444' : '#475569';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 182);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('UNIT SERIAL // HARDWARE TELEMETRY', 24, 38);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px "JetBrains Mono", monospace';
    ctx.fillText(bomb.serialNumber, 24, 108);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText(
      `BAT:${bomb.batteries}  IND:${bomb.indicator}  MOD:${bomb.modulesDefused}/${bomb.totalModules}`,
      24,
      158,
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildWirePliers(): {
  root: THREE.Group;
  jawL: THREE.Mesh;
  jawR: THREE.Mesh;
} {
  const root = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.24,
    metalness: 0.92,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: '#dc2626',
    roughness: 0.55,
    metalness: 0.08,
  });

  const pivotHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 16), steelMat);
  pivotHub.castShadow = true;
  root.add(pivotHub);

  const jawGeo = createRoundedBoxGeometry(0.036, 0.024, 0.22, 0.006, 2);
  const jawL = new THREE.Mesh(jawGeo, steelMat);
  jawL.position.set(-0.025, 0, -0.13);
  jawL.rotation.y = 0.24;
  root.add(jawL);

  const jawR = new THREE.Mesh(jawGeo, steelMat);
  jawR.position.set(0.025, 0, -0.13);
  jawR.rotation.y = -0.24;
  root.add(jawR);

  const handleGeo = new THREE.CapsuleGeometry(0.026, 0.28, 6, 10);
  const handleL = new THREE.Mesh(handleGeo, gripMat);
  handleL.rotation.x = Math.PI / 2;
  handleL.rotation.z = 0.14;
  handleL.position.set(-0.06, 0, 0.19);
  root.add(handleL);

  const handleR = new THREE.Mesh(handleGeo, gripMat);
  handleR.rotation.x = Math.PI / 2;
  handleR.rotation.z = -0.14;
  handleR.position.set(0.06, 0, 0.19);
  root.add(handleR);

  return { root, jawL, jawR };
}

export function mountSapperBombScene(
  stage: ThreeStageContext,
  bombState: BombHardwareState,
  challenge: SapperModuleChallenge,
  callbacks: {
    onCutWire: (index: number) => void;
    onToggleSwitch: (index: number) => void;
    duel?: () => DuelPad;
  },
): SapperBombHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#090c12');
  scene.fog = new THREE.Fog('#090c12', 5.5, 13);

  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(0, 3.23, 2.47);
  const rig = cameraRig(stage, new THREE.Vector3(0, 0.44, 0.11), 3.18, 3.05, !callbacks.duel);
  stage.onDispose(rig.dispose);
  scene.environmentIntensity = 0.2;
  draftingMat(scene, '#e4b17b');
  const rim = new THREE.DirectionalLight('#6eadff', 1.76);
  rim.position.set(3, 2, -4);
  scene.add(rim);
  const glow = softLight('#ff481b', 1.35, 0.34);
  glow.position.set(-1.53, 0.42, -0.44);
  scene.add(glow);

  scene.add(new THREE.AmbientLight('#94a3b8', 0.28));

  const benchSpot = new THREE.SpotLight('#fff7ed', 29, 12, Math.PI / 5, 0.64);
  benchSpot.position.set(1.85, 3.55, 1.32);
  benchSpot.castShadow = true;
  benchSpot.shadow.mapSize.set(1536, 1536);
  benchSpot.shadow.bias = -0.00015;
  benchSpot.shadow.normalBias = 0.003;
  benchSpot.shadow.radius = 4;
  scene.add(benchSpot);

  const ledLight = new THREE.PointLight('#ef4444', 1.6, 3.8);
  ledLight.position.set(-0.75, 0.72, -0.35);
  scene.add(ledLight);

  // Workbench tabletop
  const tableMat = new THREE.MeshStandardMaterial({
    color: '#9a9292',
    ...surfaceMaps('fine_grained_wood', 2, 1),
    normalScale: new THREE.Vector2(0.66, 0.66),
    roughness: 0.97,
  });
  const table = new THREE.Mesh(createRoundedBoxGeometry(16, 0.22, 10, 0.04, 2), tableMat);
  table.position.set(0, -0.14, 0);
  table.receiveShadow = true;
  scene.add(table);

  contactShadow(scene, 0, -0.011, 0.04, 3.15, 2.25, false, 0.89);
  const steel = surfaceMaps('metal_plate_02');
  // Powder-coated case
  const caseMat = new THREE.MeshStandardMaterial({
    color: '#222b39',
    normalMap: steel.normalMap,
    normalScale: new THREE.Vector2(4.5, 4.5),
    roughnessMap: steel.roughnessMap,
    roughness: 0.93,
    metalness: 0.29,
  });
  const bottomShell = new THREE.Mesh(createRoundedBoxGeometry(2.85, 0.46, 2.08, 0.07, 4), caseMat);
  bottomShell.position.set(0, 0.22, 0.04);
  bottomShell.castShadow = true;
  bottomShell.receiveShadow = true;
  scene.add(bottomShell);

  // Dense foam liner
  const foamMat = new THREE.MeshStandardMaterial({ color: '#0f1318', roughness: 0.96 });
  const foam = new THREE.Mesh(createRoundedBoxGeometry(2.62, 0.14, 1.84, 0.03, 2), foamMat);
  foam.position.set(0, 0.41, 0.04);
  foam.receiveShadow = true;
  scene.add(foam);

  const chassisMat = new THREE.MeshStandardMaterial({
    ...steel,
    color: '#778aa5',
    normalScale: new THREE.Vector2(1.7, 1.7),
    roughness: 0.66,
    metalness: 0.68,
  });
  const chassis = new THREE.Mesh(createRoundedBoxGeometry(2.42, 0.18, 1.68, 0.03, 3), chassisMat);
  chassis.position.set(0, 0.44, 0.04);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  scene.add(chassis);

  // 4 Machined hex socket bolts in panel corners
  const boltMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.22,
    metalness: 0.92,
  });
  const boltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.025, 6);
  for (const [bx, bz] of [
    [-1.08, -0.68],
    [1.08, -0.68],
    [-1.08, 0.76],
    [1.08, 0.76],
  ]) {
    const bolt = new THREE.Mesh(boltGeo, boltMat);
    bolt.position.set(bx, 0.535, bz);
    scene.add(bolt);
  }

  // Hinged lid
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.44, -0.98);
  lidPivot.rotation.x = Math.PI / 2;
  scene.add(lidPivot);
  const lidShell = new THREE.Mesh(createRoundedBoxGeometry(2.85, 1.98, 0.16, 0.07, 4), caseMat);
  lidShell.position.set(0, 0.99, -0.08);
  lidShell.castShadow = true;
  lidPivot.add(lidShell);
  // Inset lining and trim on the inside of the case.
  const lining = new THREE.Mesh(createRoundedBoxGeometry(2.63, 1.77, 0.06, 0.023, 2), foamMat);
  lining.position.set(0, 0.99, 0.012);
  lidPivot.add(lining);
  const ribs = new THREE.InstancedMesh(
    createRoundedBoxGeometry(0.082, 1.58, 0.047, 0.019, 1),
    caseMat,
    24,
  );
  for (let i = 0; i < 24; i++)
    ribs.setMatrixAt(i, new THREE.Matrix4().makeTranslation((i - 11.5) * 0.102, 0.99, 0.053));
  lidPivot.add(ribs);
  for (const x of [-1.12, 1.12]) {
    const trim = new THREE.Mesh(createRoundedBoxGeometry(0.26, 0.06, 0.104, 0.02, 1), boltMat);
    trim.position.set(x, 0.06, 0.062);
    lidPivot.add(trim);
    const latch = new THREE.Mesh(createRoundedBoxGeometry(0.31, 0.215, 0.086, 0.026, 2), foamMat);
    latch.position.set(x, 0.24, 1.098);
    scene.add(latch);
    const handle = new THREE.Mesh(
      createRoundedBoxGeometry(0.242, 0.12, 0.04, 0.014, 2),
      chassisMat,
    );
    handle.position.set(x, 0.255, 1.15);
    scene.add(handle);
  }
  const stripe = new THREE.Mesh(createRoundedBoxGeometry(2.4, 0.017, 0.02, 0.007, 1), boltMat);
  stripe.position.set(0, 0.51, -0.85);
  scene.add(stripe);

  // Riveted Serial & Telemetry LCD module + glass lens
  const serialTex = drawSerialPlate(bombState, 'idle');
  const serialMat = new THREE.MeshBasicMaterial({ map: serialTex });
  const serialPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.44), serialMat);
  serialPlate.rotation.x = -Math.PI / 2;
  serialPlate.position.set(-0.46, 0.536, -0.44);
  scene.add(serialPlate);

  const lcdGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.46),
    new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.11,
      roughness: 0.06,
      clearcoat: 1,
      depthWrite: false,
    }),
  );
  lcdGlass.rotation.x = -Math.PI / 2;
  lcdGlass.position.set(-0.46, 0.542, -0.44);
  scene.add(lcdGlass);

  // Copper-clad industrial battery cells (right rear)
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#d97706',
    roughness: 0.25,
    metalness: 0.88,
  });
  const cellMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.35,
    metalness: 0.4,
  });
  for (let b = 0; b < bombState.batteries; b++) {
    const cx = 0.42 + b * 0.25;
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.36, 18), cellMat);
    cell.rotation.z = Math.PI / 2;
    cell.position.set(cx, 0.58, -0.46);
    cell.castShadow = true;
    scene.add(cell);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.089, 0.089, 0.08, 18), copperMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(cx + 0.14, 0.58, -0.46);
    scene.add(cap);
  }

  // Armed Blinking Status Beacon
  const ledMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.065, 18, 14), ledMat);
  beaconMesh.position.set(0.95, 0.56, -0.46);
  scene.add(beaconMesh);

  // Interactive Wires or Switches + Pliers Tool
  const wireEntries: WireMeshEntry[] = [];
  const switchEntries: SwitchMeshEntry[] = [];
  const hitTargets: THREE.Mesh[] = [];
  const sparks: SparkParticle[] = [];

  const pliers = buildWirePliers();
  pliers.root.position.set(0.9, 1.05, 0.85);
  pliers.root.visible = challenge.kind === 'wires';
  scene.add(pliers.root);
  let pliersTarget = new THREE.Vector3(0.9, 0.92, 0.72);
  let pliersSnapTimer = 0;

  if (challenge.kind === 'wires') {
    const count = challenge.wires.length;
    const socketMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.45,
      metalness: 0.7,
    });
    const collarMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.28,
      metalness: 0.9,
    });

    for (let i = 0; i < count; i++) {
      const wire = challenge.wires[i];
      const zPos = -0.02 + i * (0.64 / Math.max(1, count - 1));
      const group = new THREE.Group();
      scene.add(group);

      const sockL = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.09, 14), socketMat);
      sockL.position.set(-0.96, 0.54, zPos);
      group.add(sockL);
      const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), collarMat);
      colL.rotation.z = Math.PI / 2;
      colL.position.set(-0.9, 0.56, zPos);
      group.add(colL);

      const sockR = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.09, 14), socketMat);
      sockR.position.set(0.96, 0.54, zPos);
      group.add(sockR);
      const colR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), collarMat);
      colR.rotation.z = Math.PI / 2;
      colR.position.set(0.9, 0.56, zPos);
      group.add(colR);

      const wireMat = new THREE.MeshStandardMaterial({
        color: wire.hex,
        roughness: 0.34,
        metalness: 0.08,
      });

      const wholeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.92, 0.56, zPos),
        new THREE.Vector3(-0.42, 0.74, zPos - 0.02),
        new THREE.Vector3(0.42, 0.75, zPos + 0.02),
        new THREE.Vector3(0.92, 0.56, zPos),
      ]);
      const wholeMesh = new THREE.Mesh(
        new THREE.TubeGeometry(wholeCurve, 28, 0.042, 12, false),
        wireMat,
      );
      wholeMesh.castShadow = true;
      group.add(wholeMesh);

      const leftEnd = new THREE.Vector3(-0.18, 0.61, zPos - 0.03);
      const leftCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.92, 0.56, zPos),
        new THREE.Vector3(-0.56, 0.68, zPos - 0.01),
        leftEnd,
      ]);
      const cutLeftMesh = new THREE.Mesh(
        new THREE.TubeGeometry(leftCurve, 14, 0.042, 12, false),
        wireMat,
      );
      cutLeftMesh.visible = false;
      cutLeftMesh.castShadow = true;
      group.add(cutLeftMesh);

      const rightStart = new THREE.Vector3(0.18, 0.6, zPos + 0.04);
      const rightCurve = new THREE.CatmullRomCurve3([
        rightStart,
        new THREE.Vector3(0.56, 0.69, zPos + 0.01),
        new THREE.Vector3(0.92, 0.56, zPos),
      ]);
      const cutRightMesh = new THREE.Mesh(
        new THREE.TubeGeometry(rightCurve, 14, 0.042, 12, false),
        wireMat,
      );
      cutRightMesh.visible = false;
      cutRightMesh.castShadow = true;
      group.add(cutRightMesh);

      // Exposed glinting copper wire cores when cut
      const coreGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.055, 10);
      const copperLeft = new THREE.Mesh(coreGeo, copperMat);
      copperLeft.rotation.z = Math.PI / 2 - 0.25;
      copperLeft.position.copy(leftEnd).add(new THREE.Vector3(0.02, -0.005, 0));
      copperLeft.visible = false;
      group.add(copperLeft);

      const copperRight = new THREE.Mesh(coreGeo, copperMat);
      copperRight.rotation.z = Math.PI / 2 + 0.25;
      copperRight.position.copy(rightStart).add(new THREE.Vector3(-0.02, -0.005, 0));
      copperRight.visible = false;
      group.add(copperRight);

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.26, 0.14),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(0, 0.66, zPos);
      hitMesh.userData = { wireIndex: i };
      group.add(hitMesh);
      hitTargets.push(hitMesh);

      wireEntries.push({
        index: i,
        group,
        hitMesh,
        wholeMesh,
        cutLeftMesh,
        cutRightMesh,
        copperLeft,
        copperRight,
        mat: wireMat,
        cut: wire.cut,
      });
    }
  } else {
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.85,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.16,
      metalness: 0.94,
    });

    for (let i = 0; i < 4; i++) {
      const xPos = -0.78 + i * 0.52;
      const zPos = 0.24;

      const pad = new THREE.Mesh(createRoundedBoxGeometry(0.36, 0.05, 0.56, 0.015, 2), baseMat);
      pad.position.set(xPos, 0.545, zPos);
      pad.castShadow = true;
      scene.add(pad);

      // Protective chrome toggle guard rails
      for (const gx of [-0.14, 0.14]) {
        const guard = new THREE.Mesh(
          new THREE.TorusGeometry(0.085, 0.012, 8, 14, Math.PI),
          chromeMat,
        );
        guard.rotation.y = Math.PI / 2;
        guard.position.set(xPos + gx, 0.57, zPos + 0.04);
        scene.add(guard);
      }

      const swLedMat = new THREE.MeshStandardMaterial({
        color: '#334155',
        emissive: '#000000',
        emissiveIntensity: 0,
      });
      const swLed = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), swLedMat);
      swLed.position.set(xPos, 0.575, zPos - 0.18);
      scene.add(swLed);

      const leverPivot = new THREE.Group();
      leverPivot.position.set(xPos, 0.57, zPos + 0.04);
      leverPivot.rotation.x = 0.48;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.28, 12), chromeMat);
      stalk.position.y = 0.13;
      stalk.castShadow = true;
      leverPivot.add(stalk);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 14), chromeMat);
      tip.position.y = 0.27;
      leverPivot.add(tip);
      scene.add(leverPivot);

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.42, callbacks.duel ? 0.97 : 0.62),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(xPos, 0.66, callbacks.duel ? zPos + 0.13 : zPos);
      hitMesh.userData = { switchIndex: i };
      scene.add(hitMesh);
      hitTargets.push(hitMesh);

      switchEntries.push({
        index: i,
        leverPivot,
        hitMesh,
        ledMat: swLedMat,
        on: false,
      });
    }
  }

  let hoveredIndex = -1;
  let outcome: 'idle' | 'ok' | 'boom' = 'idle';

  const digits = callbacks.duel
    ? switchEntries.map((_, i) => {
        const digit = digitSprite(i, 0.25);
        digit.position.set(-0.78 + i * 0.52, 0.625, 0.65);
        scene.add(digit);
        return digit;
      })
    : [];
  const sparkGeo = new THREE.BoxGeometry(0.026, 0.026, 0.026);
  stage.onDispose(() => sparkGeo.dispose());
  const spawnSparks = (pos: THREE.Vector3, colorHex: string, count = 24) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
      m.position.copy(pos);
      scene.add(m);
      sparks.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.4,
          1.4 + Math.random() * 2.8,
          (Math.random() - 0.5) * 3.4,
        ),
        life: 0.6 + Math.random() * 0.25,
      });
    }
  };

  setOnPointerMove(({ raycaster }) => {
    const hits = raycaster.intersectObjects(hitTargets, false);
    const hit = hits[0]?.object;
    const nextIdx =
      hit && typeof hit.userData.wireIndex === 'number'
        ? hit.userData.wireIndex
        : hit && typeof hit.userData.switchIndex === 'number'
          ? hit.userData.switchIndex
          : -1;

    hoveredIndex = nextIdx;
    setCursor(nextIdx >= 0 ? 'pointer' : 'default');

    for (const w of wireEntries) {
      if (w.cut) continue;
      const isHover = w.index === nextIdx;
      w.mat.emissive.set(
        isHover
          ? challenge.kind === 'wires'
            ? challenge.wires[w.index].hex
            : '#ffffff'
          : '#000000',
      );
      w.mat.emissiveIntensity = isHover ? 0.42 : 0;
      if (isHover) {
        pliersTarget.set(0.06, 0.8, w.hitMesh.position.z + 0.14);
      }
    }
  });

  setOnPointerClick(({ raycaster }) => {
    const hits = raycaster.intersectObjects(hitTargets, false);
    const hit = hits[0]?.object;
    if (!hit) return;
    if (typeof hit.userData.wireIndex === 'number') {
      const entry = wireEntries[hit.userData.wireIndex];
      if (entry && !entry.cut) {
        pliersTarget.set(0.0, 0.72, entry.hitMesh.position.z + 0.06);
        pliersSnapTimer = 0.28;
        callbacks.onCutWire(hit.userData.wireIndex);
      }
    } else if (typeof hit.userData.switchIndex === 'number') {
      callbacks.onToggleSwitch(hit.userData.switchIndex);
    }
  });

  setOnFrame((dt, elapsed) => {
    rig.frame(dt, elapsed);
    glow.material.opacity = 0.34 + Math.sin(elapsed * 3) * 0.14;
    const lidT = callbacks.duel || stage.reducedMotion ? 1 : Math.min(1, elapsed / 0.85);
    if (callbacks.duel) {
      const pad = callbacks.duel();
      switchEntries.forEach((sw, i) => {
        const choice = pad.choices[i];
        const on =
          choice?.state === 'picked' || choice?.state === 'correct' || choice?.state === 'wrong';
        const highlight = hoveredIndex === i || pad.hovered === i;
        sw.leverPivot.rotation.x = THREE.MathUtils.damp(
          sw.leverPivot.rotation.x,
          on ? -0.48 : highlight ? 0.26 : 0.48,
          24,
          dt,
        );
        const color = padColor(pad, i);
        sw.ledMat.color.set(color);
        sw.ledMat.emissive.set(color);
        sw.ledMat.emissiveIntensity = on || highlight ? 2 : 0.65;
        digits[i].material.color.set(color);
      });
    }
    lidPivot.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -0.34, easeOutCubic(lidT));

    // Smooth pliers hover & snap animation
    if (pliers.root.visible) {
      const k = 1 - Math.exp(-14 * dt);
      if (hoveredIndex < 0 && pliersSnapTimer <= 0) {
        pliersTarget.set(0.95, 0.88 + Math.sin(elapsed * 2) * 0.025, 0.74);
      }
      pliers.root.position.lerp(pliersTarget, k);
      if (pliersSnapTimer > 0) {
        pliersSnapTimer = Math.max(0, pliersSnapTimer - dt);
        const snapAngle = Math.sin((pliersSnapTimer / 0.28) * Math.PI);
        pliers.jawL.rotation.y = 0.24 - snapAngle * 0.22;
        pliers.jawR.rotation.y = -0.24 + snapAngle * 0.22;
      } else {
        pliers.jawL.rotation.y = 0.24;
        pliers.jawR.rotation.y = -0.24;
      }
    }

    if (!callbacks.duel) {
      for (const sw of switchEntries) {
        sw.leverPivot.rotation.x = THREE.MathUtils.damp(
          sw.leverPivot.rotation.x,
          sw.on ? -0.48 : sw.index === hoveredIndex ? 0.31 : 0.48,
          22,
          dt,
        );
      }
    }
    if (outcome === 'ok') {
      ledMat.color.set('#10b981');
      ledMat.emissive.set('#10b981');
      ledMat.emissiveIntensity = 1.6;
      ledLight.color.set('#10b981');
      ledLight.intensity = 1.8;
    } else if (outcome === 'boom') {
      const flash = stage.reducedMotion ? 1 : 1.8 + Math.sin(elapsed * 7) * 0.86;
      ledMat.color.set('#ef4444');
      ledMat.emissive.set('#ef4444');
      ledMat.emissiveIntensity = flash;
      ledLight.intensity = flash;
    } else {
      const pulse = stage.reducedMotion ? 1 : 0.45 + Math.abs(Math.sin(elapsed * 3.8)) * 1.45;
      ledMat.emissiveIntensity = pulse;
      ledLight.intensity = pulse;
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        sparks.splice(i, 1);
      } else {
        s.vel.y -= 9.8 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
      }
    }
  });

  return {
    markWireCut: (wireIndex: number, success: boolean) => {
      const entry = wireEntries[wireIndex];
      if (!entry) return;
      outcome = success ? 'ok' : 'boom';
      entry.cut = true;
      entry.wholeMesh.visible = false;
      entry.cutLeftMesh.visible = true;
      entry.cutRightMesh.visible = true;
      entry.copperLeft.visible = true;
      entry.copperRight.visible = true;
      pliersSnapTimer = 0.28;
      spawnSparks(entry.hitMesh.position.clone(), success ? '#34d399' : '#f97316');
    },
    setSwitches: (bits: [boolean, boolean, boolean, boolean]) => {
      for (let i = 0; i < switchEntries.length; i++) {
        const sw = switchEntries[i];
        sw.on = bits[i];

        sw.ledMat.color.set(bits[i] ? '#10b981' : '#334155');
        sw.ledMat.emissive.set(bits[i] ? '#10b981' : '#000000');
        sw.ledMat.emissiveIntensity = bits[i] ? 1.8 : 0;
      }
    },
    setOutcome: (success: boolean) => {
      outcome = success ? 'ok' : 'boom';
      serialPlate.material.map?.dispose();
      serialPlate.material.map = drawSerialPlate(bombState, outcome);
      serialPlate.material.needsUpdate = true;
      if (!success) {
        spawnSparks(new THREE.Vector3(0, 0.72, 0), '#ef4444', 32);
      }
    },
  };
}
