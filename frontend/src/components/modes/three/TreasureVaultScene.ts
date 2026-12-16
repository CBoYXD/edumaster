import * as THREE from 'three';
import type { VaultLootItem } from '../../../engine/modeActions';
import {
  createBrushedMetalTextures,
  createRoundedBoxGeometry,
  createStoneTextures,
} from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface TreasureVaultHandle {
  launchGrapple: () => void;
}

export interface GrappleCatchEvent {
  item: VaultLootItem;
  deltaPoints: number;
  multiplierUsed: boolean;
  nextMultiplierActive: boolean;
}

export function mountTreasureVaultScene(
  stage: ThreeStageContext,
  initialItems: VaultLootItem[],
  callbacks: {
    onLaunchStart: () => void;
    onItemResolved: (ev: GrappleCatchEvent) => void;
  },
): TreasureVaultHandle {
  const { scene, camera, setOnFrame, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#0c0906');
  scene.fog = new THREE.Fog('#0c0906', 6, 15);

  camera.fov = 39;
  camera.updateProjectionMatrix();
  camera.position.set(0, 3.65, 4.45);
  camera.lookAt(0, 0.22, 0.24);

  scene.add(new THREE.AmbientLight('#f59e0b', 0.42));
  const overhead = new THREE.DirectionalLight('#fef3c7', 1.35);
  overhead.position.set(0, 5.4, 2.5);
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(1024, 1024);
  scene.add(overhead);

  const torchL = new THREE.PointLight('#fb923c', 2.8, 7.5);
  torchL.position.set(-2.95, 1.85, -0.5);
  scene.add(torchL);

  const torchR = new THREE.PointLight('#fb923c', 2.8, 7.5);
  torchR.position.set(2.95, 1.85, -0.5);
  scene.add(torchR);

  // Chiseled basalt stone masonry floor & rear vault wall
  const stoneTex = createStoneTextures(3.5, 2.5);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.04,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.08,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 7.5), stoneMat);
  floor.position.set(0, -0.24, 0.4);
  floor.receiveShadow = true;
  scene.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 5.2, 0.45), stoneMat);
  backWall.position.set(0, 2.1, -2.55);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // Wall-mounted iron torch sconces & glowing flame cones
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.5, metalness: 0.82 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  for (const sx of [-2.95, 2.95]) {
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.42, 10), ironMat);
    bracket.position.set(sx, 1.62, -2.25);
    bracket.rotation.x = 0.25;
    scene.add(bracket);

    const torchFlame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 12), flameMat);
    torchFlame.position.set(sx, 1.88, -2.18);
    scene.add(torchFlame);
  }

  // Carved stone vault arch frame behind the winch
  const archFrame = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.24, 12, 32, Math.PI),
    stoneMat,
  );
  archFrame.position.set(0, 0.55, -2.15);
  scene.add(archFrame);

  // Overhead Brushed Steel Winch & Forged Mechanical Claw
  const winchSteel = createBrushedMetalTextures('#64748b', 1.5, 1);
  const metalMat = new THREE.MeshStandardMaterial({
    map: winchSteel.map,
    roughnessMap: winchSteel.roughnessMap,
    roughness: 0.28,
    metalness: 0.9,
  });

  const rigPos = new THREE.Vector3(0, 1.45, -1.7);
  const rigMount = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.28, 0.42, 0.04, 2), metalMat);
  rigMount.position.copy(rigPos);
  rigMount.castShadow = true;
  scene.add(rigMount);

  const pivot = new THREE.Group();
  pivot.position.copy(rigPos);
  scene.add(pivot);

  const cableGeo = new THREE.CylinderGeometry(0.02, 0.02, 1, 10);
  cableGeo.rotateX(Math.PI / 2);
  const cableMesh = new THREE.Mesh(
    cableGeo,
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.2 }),
  );
  cableMesh.castShadow = true;
  pivot.add(cableMesh);

  // Dotted aim laser sight
  const guideMat = new THREE.LineDashedMaterial({
    color: '#fbbf24',
    dashSize: 0.14,
    gapSize: 0.1,
    transparent: true,
    opacity: 0.58,
  });
  const guideGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0.3),
    new THREE.Vector3(0, -1.05, 3.85),
  ]);
  const guideLine = new THREE.Line(guideGeo, guideMat);
  guideLine.computeLineDistances();
  pivot.add(guideLine);

  // Forged 3-prong mechanical claw
  const clawGroup = new THREE.Group();
  const clawMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.92,
    roughness: 0.2,
  });
  const clawHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 16), clawMat);
  clawHub.rotation.x = Math.PI / 2;
  clawGroup.add(clawHub);

  for (let p = 0; p < 3; p++) {
    const arm = new THREE.Group();
    arm.rotation.z = (p / 3) * Math.PI * 2;
    const prong = new THREE.Mesh(createRoundedBoxGeometry(0.042, 0.18, 0.24, 0.01, 2), clawMat);
    prong.position.set(0, 0.12, 0.09);
    prong.rotation.x = 0.44;
    arm.add(prong);
    clawGroup.add(arm);
  }
  pivot.add(clawGroup);

  // Populate Vault Loot Items with realistic PBR & refractive crystal materials
  const items: VaultLootItem[] = initialItems.map((it) => ({ ...it }));
  const itemMeshes = new Map<string, THREE.Object3D>();

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    metalness: 0.94,
    roughness: 0.16,
  });
  const emeraldMat = new THREE.MeshPhysicalMaterial({
    color: '#10b981',
    roughness: 0.06,
    metalness: 0.04,
    transmission: 0.82,
    ior: 1.58,
    thickness: 0.45,
    clearcoat: 1,
    emissive: '#065f46',
    emissiveIntensity: 0.45,
  });
  const prismMat = new THREE.MeshPhysicalMaterial({
    color: '#e879f9',
    roughness: 0.05,
    metalness: 0.05,
    transmission: 0.86,
    ior: 1.65,
    thickness: 0.4,
    clearcoat: 1,
    emissive: '#a21caf',
    emissiveIntensity: 0.65,
  });
  const woodChestMat = new THREE.MeshStandardMaterial({
    color: '#78350f',
    roughness: 0.68,
    metalness: 0.08,
  });
  const bombIronMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.44,
    metalness: 0.78,
  });

  for (const item of items) {
    const grp = new THREE.Group();
    grp.position.set(item.x, 0.16, item.z);
    if (item.kind === 'coin') {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 22), goldMat);
      coin.rotation.x = 0.35;
      coin.castShadow = true;
      grp.add(coin);
    } else if (item.kind === 'emerald') {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), emeraldMat);
      gem.position.y = 0.09;
      gem.castShadow = true;
      grp.add(gem);
    } else if (item.kind === 'chest') {
      const body = new THREE.Mesh(createRoundedBoxGeometry(0.48, 0.30, 0.34, 0.03, 2), woodChestMat);
      body.position.y = 0.05;
      body.castShadow = true;
      grp.add(body);
      const band = new THREE.Mesh(createRoundedBoxGeometry(0.50, 0.06, 0.36, 0.015, 2), goldMat);
      band.position.y = 0.14;
      grp.add(band);
    } else if (item.kind === 'crown') {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.15, 10), goldMat);
      ring.position.y = 0.08;
      ring.castShadow = true;
      grp.add(ring);
      const ruby = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.075, 0),
        new THREE.MeshPhysicalMaterial({ color: '#e11d48', transmission: 0.7, roughness: 0.06 }),
      );
      ruby.position.set(0, 0.18, 0.14);
      grp.add(ruby);
    } else if (item.kind === 'multiplier') {
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), prismMat);
      prism.scale.set(0.85, 1.45, 0.85);
      prism.position.y = 0.12;
      prism.castShadow = true;
      grp.add(prism);
    } else {
      const mine = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 16), bombIronMat);
      mine.position.y = 0.08;
      mine.castShadow = true;
      grp.add(mine);
      const fuse = new THREE.Mesh(
        new THREE.SphereGeometry(0.058, 10, 10),
        new THREE.MeshBasicMaterial({ color: '#ef4444' }),
      );
      fuse.position.set(0, 0.31, 0);
      grp.add(fuse);
    }
    scene.add(grp);
    itemMeshes.set(item.id, grp);
  }

  let state: 'swing' | 'extend' | 'retract' = 'swing';
  let swingAngle = 0;
  let reach = 0.55;
  let caughtItem: VaultLootItem | null = null;
  let multiplierActive = false;

  const particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
  const spawnBurst = (pos: THREE.Vector3, colorHex: string) => {
    const pGeo = new THREE.OctahedronGeometry(0.04, 0);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.2,
          1.4 + Math.random() * 2.2,
          (Math.random() - 0.5) * 3.2,
        ),
        life: 0.52,
      });
    }
  };

  const updateCableAndClaw = () => {
    cableMesh.scale.set(1, reach, 1);
    cableMesh.position.set(0, -0.35 * (reach / 3.4), reach / 2);
    clawGroup.position.set(0, -0.65 * (reach / 3.4), reach);
    if (caughtItem) {
      const m = itemMeshes.get(caughtItem.id);
      if (m) {
        const worldPos = new THREE.Vector3();
        clawGroup.getWorldPosition(worldPos);
        m.position.copy(worldPos);
      }
    }
  };
  updateCableAndClaw();

  const triggerLaunch = () => {
    if (state !== 'swing') return;
    state = 'extend';
    guideLine.visible = false;
    callbacks.onLaunchStart();
  };

  setCursor('pointer');
  setOnPointerClick(() => triggerLaunch());

  setOnFrame((dt, elapsed) => {
    torchL.intensity = 2.6 + Math.sin(elapsed * 9.5) * 0.4;
    torchR.intensity = 2.6 + Math.cos(elapsed * 8.4) * 0.4;

    for (const item of items) {
      if (
        !item.collected &&
        (item.kind === 'emerald' || item.kind === 'multiplier' || item.kind === 'crown')
      ) {
        const m = itemMeshes.get(item.id);
        if (m) m.rotation.y += dt * 1.9;
      }
    }

    if (state === 'swing') {
      swingAngle = Math.sin(elapsed * 1.9) * 0.88;
      pivot.rotation.y = swingAngle;
      reach = 0.55;
      guideLine.visible = true;
      updateCableAndClaw();
    } else if (state === 'extend') {
      reach += dt * 4.4;
      updateCableAndClaw();

      const clawWorld = new THREE.Vector3();
      clawGroup.getWorldPosition(clawWorld);

      for (const item of items) {
        if (item.collected) continue;
        const dx = clawWorld.x - item.x;
        const dz = clawWorld.z - item.z;
        if (Math.hypot(dx, dz) <= item.radius + 0.18) {
          item.collected = true;
          caughtItem = item;
          state = 'retract';
          spawnBurst(clawWorld, item.isTrap ? '#ef4444' : item.colorHex);
          break;
        }
      }

      if (reach >= 3.45) {
        state = 'retract';
      }
    } else if (state === 'retract') {
      const speed = caughtItem ? 3.8 / caughtItem.weight : 5.2;
      reach -= dt * speed;
      updateCableAndClaw();

      if (reach <= 0.55) {
        reach = 0.55;
        state = 'swing';
        if (caughtItem) {
          const resolved = caughtItem;
          caughtItem = null;
          const m = itemMeshes.get(resolved.id);
          if (m) m.visible = false;

          let deltaPoints = resolved.basePoints;
          let multiplierUsed = false;
          let nextMultiplierActive = multiplierActive;

          if (resolved.isMultiplier) {
            nextMultiplierActive = true;
          } else if (resolved.isTrap) {
            nextMultiplierActive = false;
          } else if (multiplierActive) {
            deltaPoints *= 2;
            multiplierUsed = true;
            nextMultiplierActive = false;
          }
          multiplierActive = nextMultiplierActive;
          clawMat.emissive.set(multiplierActive ? '#d946ef' : '#000000');
          clawMat.emissiveIntensity = multiplierActive ? 1.2 : 0;

          callbacks.onItemResolved({
            item: resolved,
            deltaPoints,
            multiplierUsed,
            nextMultiplierActive,
          });
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        particles.splice(i, 1);
      } else {
        p.vel.y -= 6 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
      }
    }
  });

  return {
    launchGrapple: triggerLaunch,
  };
}
