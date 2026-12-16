import * as THREE from 'three';
import type { VaultLootItem } from '../../../engine/modeActions';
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

  scene.background = new THREE.Color('#100c07');
  scene.fog = new THREE.Fog('#100c07', 6, 15);

  camera.fov = 40;
  camera.updateProjectionMatrix();
  camera.position.set(0, 3.6, 4.4);
  camera.lookAt(0, 0.25, 0.25);

  // Torch & gold ambient lighting
  scene.add(new THREE.AmbientLight('#eab308', 0.55));
  const overhead = new THREE.DirectionalLight('#fef3c7', 1.25);
  overhead.position.set(0, 5.2, 2.4);
  overhead.castShadow = true;
  scene.add(overhead);

  const torchL = new THREE.PointLight('#f97316', 2.4, 7);
  torchL.position.set(-2.9, 1.8, -0.6);
  scene.add(torchL);

  const torchR = new THREE.PointLight('#f97316', 2.4, 7);
  torchR.position.set(2.9, 1.8, -0.6);
  scene.add(torchR);

  // Stone chamber floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 7),
    new THREE.MeshStandardMaterial({ color: '#1b1611', roughness: 0.92, metalness: 0.08 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Stone arch pillars in back
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#292118', roughness: 0.88 });
  for (const px of [-2.8, 2.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 0.55), stoneMat);
    pillar.position.set(px, 1.4, -1.6);
    scene.add(pillar);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.45, 0.6), stoneMat);
  archTop.position.set(0, 2.75, -1.6);
  scene.add(archTop);

  // Loot meshes
  const itemMeshes = new Map<string, THREE.Object3D>();
  const items = initialItems.map((it) => ({ ...it }));

  for (const item of items) {
    let mesh: THREE.Object3D;
    if (item.kind === 'emerald' || item.kind === 'multiplier') {
      mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(item.radius, 0),
        new THREE.MeshStandardMaterial({
          color: item.colorHex,
          emissive: item.colorHex,
          emissiveIntensity: item.isMultiplier ? 0.65 : 0.35,
          roughness: 0.15,
          metalness: 0.3,
        }),
      );
      mesh.position.set(item.x, item.radius + 0.05, item.z);
    } else if (item.kind === 'crown') {
      const grp = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(item.radius * 0.9, item.radius * 0.72, 0.22, 8),
        new THREE.MeshStandardMaterial({
          color: '#fbbf24',
          emissive: '#d97706',
          emissiveIntensity: 0.28,
          metalness: 0.85,
          roughness: 0.22,
        }),
      );
      grp.add(base);
      mesh = grp;
      mesh.position.set(item.x, 0.16, item.z);
    } else if (item.kind === 'bomb') {
      const grp = new THREE.Group();
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(item.radius * 0.85, item.radius * 0.85, 0.4, 14),
        new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }),
      );
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(item.radius * 0.88, item.radius * 0.88, 0.08, 14),
        new THREE.MeshBasicMaterial({ color: '#facc15' }),
      );
      grp.add(barrel, band);
      mesh = grp;
      mesh.position.set(item.x, 0.2, item.z);
    } else if (item.kind === 'chest') {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.3, 0.34),
        new THREE.MeshStandardMaterial({
          color: '#d97706',
          metalness: 0.65,
          roughness: 0.3,
          emissive: '#92400e',
          emissiveIntensity: 0.2,
        }),
      );
      mesh.position.set(item.x, 0.15, item.z);
    } else {
      // Gold bar
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.18),
        new THREE.MeshStandardMaterial({
          color: '#facc15',
          metalness: 0.9,
          roughness: 0.2,
          emissive: '#ca8a04',
          emissiveIntensity: 0.2,
        }),
      );
      mesh.position.set(item.x, 0.08, item.z);
    }
    scene.add(mesh);
    itemMeshes.set(item.id, mesh);
  }

  // Swinging Grapple Hook Rig mounted at back-top center (0, 2.2, -1.25)
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.35, -1.2);
  scene.add(pivot);

  const turret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.8, roughness: 0.25 }),
  );
  pivot.add(turret);

  const clawMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.85,
    roughness: 0.22,
    emissive: '#000000',
    emissiveIntensity: 0,
  });

  const cableMat = new THREE.MeshBasicMaterial({ color: '#94a3b8' });
  const cableMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), cableMat);
  cableMesh.rotation.x = Math.PI / 2;
  pivot.add(cableMesh);

  // Subtle floor laser guide line showing aim direction
  const guideMat = new THREE.MeshBasicMaterial({
    color: '#f5b73b',
    transparent: true,
    opacity: 0.32,
  });
  const guideLine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 3.6), guideMat);
  guideLine.position.set(0, -1.28, 1.8);
  pivot.add(guideLine);

  const clawGroup = new THREE.Group();
  const clawHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), clawMat);
  clawGroup.add(clawHead);
  pivot.add(clawGroup);

  type GrappleState = 'swing' | 'extend' | 'retract';
  let state: GrappleState = 'swing';
  let swingAngle = 0;
  let reach = 0.55;
  let caughtItem: VaultLootItem | null = null;
  let multiplierActive = false;

  const particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
  const pGeo = new THREE.SphereGeometry(0.04, 6, 6);

  const spawnBurst = (pos: THREE.Vector3, colorHex: string) => {
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3,
          1.2 + Math.random() * 2.2,
          (Math.random() - 0.5) * 3,
        ),
        life: 0.5,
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
    // Flicker torches & spin crystals
    torchL.intensity = 2.2 + Math.sin(elapsed * 9) * 0.35;
    torchR.intensity = 2.2 + Math.cos(elapsed * 8.2) * 0.35;

    for (const item of items) {
      if (!item.collected && (item.kind === 'emerald' || item.kind === 'multiplier' || item.kind === 'crown')) {
        const m = itemMeshes.get(item.id);
        if (m) m.rotation.y += dt * 1.8;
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

      // Check collision in world XZ plane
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
          if (item.isTrap) {
            spawnBurst(clawWorld, '#ef4444');
          } else {
            spawnBurst(clawWorld, item.colorHex);
          }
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
