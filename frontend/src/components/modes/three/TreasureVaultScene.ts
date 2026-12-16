import * as THREE from 'three';
import {
  pickTreasureTroveItem,
  TREASURE_TROVE_DIFFICULTY,
  type TreasureTroveItem,
} from '../../../engine/modeActions';
import { createRng } from '../../../engine/prng';
import type { ModeDifficulty } from '../../../types/curriculum';
import {
  createRoundedBoxGeometry,
  createStoneTextures,
  createWalnutWoodTextures,
} from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface TreasureVaultHandle {
  stopSpawning: () => void;
  setChestFill: (gold: number) => void;
}

export interface TreasureTapEvent {
  item: TreasureTroveItem;
  isTrash: boolean;
  pointsDelta: number;
}

interface FallingEntry {
  item: TreasureTroveItem;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  swayPhase: number;
  state: 'fall' | 'zip' | 'done';
  zipT: number;
  zipStart: THREE.Vector3;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

function createGoldenSkullMesh(goldMat: THREE.Material, rubyMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 16), goldMat);
  cranium.scale.set(0.95, 1.05, 1.02);
  cranium.position.y = 0.04;
  cranium.castShadow = true;
  grp.add(cranium);

  const jaw = new THREE.Mesh(createRoundedBoxGeometry(0.18, 0.12, 0.16, 0.025, 2), goldMat);
  jaw.position.set(0, -0.10, 0.04);
  jaw.castShadow = true;
  grp.add(jaw);

  // Iconic Kahoot glowing ruby eyes
  for (const ex of [-0.068, 0.068]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), rubyMat);
    eye.position.set(ex, 0.04, 0.16);
    grp.add(eye);
  }
  return grp;
}

function createTrashMesh(kind: TreasureTroveItem['kind']): THREE.Group {
  const grp = new THREE.Group();
  const rustMat = new THREE.MeshStandardMaterial({
    color: '#6b6257',
    roughness: 0.92,
    metalness: 0.18,
  });
  const darkBand = new THREE.MeshStandardMaterial({
    color: '#292524',
    roughness: 0.96,
    metalness: 0.05,
  });

  if (kind === 'trash_can') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.34, 16), rustMat);
    can.castShadow = true;
    grp.add(can);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.154, 0.14, 16), darkBand);
    grp.add(label);
  } else if (kind === 'trash_boot') {
    const bootMat = new THREE.MeshStandardMaterial({ color: '#44362c', roughness: 0.94 });
    const shaft = new THREE.Mesh(createRoundedBoxGeometry(0.17, 0.28, 0.17, 0.04, 2), bootMat);
    shaft.position.set(-0.04, 0.06, 0);
    shaft.castShadow = true;
    grp.add(shaft);
    const foot = new THREE.Mesh(createRoundedBoxGeometry(0.30, 0.12, 0.18, 0.04, 2), bootMat);
    foot.position.set(0.04, -0.11, 0);
    foot.castShadow = true;
    grp.add(foot);
  } else {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.21, 0),
      new THREE.MeshStandardMaterial({ color: '#52525b', roughness: 0.98, metalness: 0.02 }),
    );
    rock.scale.set(1.1, 0.85, 0.95);
    rock.castShadow = true;
    grp.add(rock);
  }
  return grp;
}

export function mountTreasureVaultScene(
  stage: ThreeStageContext,
  config: {
    seed: number;
    roundIndex: number;
    difficulty: ModeDifficulty;
  },
  callbacks: {
    onHitItem: (ev: TreasureTapEvent) => void;
  },
): TreasureVaultHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;
  const diffCfg = TREASURE_TROVE_DIFFICULTY[config.difficulty];
  const rng = createRng(config.seed ^ (config.roundIndex * 5381 + 0x7a3e));

  scene.background = new THREE.Color('#0c0906');
  scene.fog = new THREE.Fog('#0c0906', 7, 16);

  camera.fov = 41;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.28, 5.25);
  camera.lookAt(0, 0.85, 0);

  scene.add(new THREE.AmbientLight('#f59e0b', 0.45));
  const overhead = new THREE.DirectionalLight('#fef3c7', 1.4);
  overhead.position.set(0.6, 5.2, 3.6);
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(1024, 1024);
  scene.add(overhead);

  const torchL = new THREE.PointLight('#fb923c', 2.6, 8);
  torchL.position.set(-2.9, 1.8, -0.3);
  scene.add(torchL);

  const torchR = new THREE.PointLight('#fb923c', 2.6, 8);
  torchR.position.set(2.9, 1.8, -0.3);
  scene.add(torchR);

  // Stone dungeon vault wall + floor
  const stoneTex = createStoneTextures(4, 3);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.035,
    roughnessMap: stoneTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.06,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 8), stoneMat);
  floor.position.set(0, -1.08, 0.2);
  floor.receiveShadow = true;
  scene.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 7.5, 0.4), stoneMat);
  backWall.position.set(0, 1.9, -1.65);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // Wall sconces
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.5, metalness: 0.82 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
  for (const sx of [-2.85, 2.85]) {
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.42, 10), ironMat);
    bracket.position.set(sx, 1.62, -1.36);
    bracket.rotation.x = 0.25;
    scene.add(bracket);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 12), flameMat);
    flame.position.set(sx, 1.88, -1.3);
    scene.add(flame);
  }

  // Shared photorealistic loot materials
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    metalness: 0.94,
    roughness: 0.14,
  });
  const rubyMat = new THREE.MeshStandardMaterial({
    color: '#e11d48',
    emissive: '#be123c',
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });
  const emeraldMat = new THREE.MeshPhysicalMaterial({
    color: '#10b981',
    roughness: 0.05,
    metalness: 0.04,
    transmission: 0.84,
    ior: 1.58,
    thickness: 0.45,
    clearcoat: 1,
    emissive: '#065f46',
    emissiveIntensity: 0.5,
  });
  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.05,
    metalness: 0.04,
    transmission: 0.84,
    ior: 1.62,
    thickness: 0.45,
    clearcoat: 1,
    emissive: '#0369a1',
    emissiveIntensity: 0.55,
  });

  // Central Open Treasure Chest at bottom-center (like Kahoot! Treasure Trove chest)
  const chestGroup = new THREE.Group();
  const chestBasePos = new THREE.Vector3(0, -0.58, 0.72);
  chestGroup.position.copy(chestBasePos);
  scene.add(chestGroup);

  const walnut = createWalnutWoodTextures(1.5, 1.2);
  const chestWoodMat = new THREE.MeshStandardMaterial({
    map: walnut.map,
    bumpMap: walnut.bumpMap,
    bumpScale: 0.015,
    roughness: 0.54,
    metalness: 0.06,
  });

  const chestBody = new THREE.Mesh(
    createRoundedBoxGeometry(1.36, 0.58, 0.84, 0.04, 3),
    chestWoodMat,
  );
  chestBody.castShadow = true;
  chestBody.receiveShadow = true;
  chestGroup.add(chestBody);

  // Brass straps & golden lock clasp
  for (const bx of [-0.52, 0.52]) {
    const strap = new THREE.Mesh(createRoundedBoxGeometry(0.1, 0.6, 0.86, 0.02, 2), goldMat);
    strap.position.x = bx;
    chestGroup.add(strap);
  }
  const clasp = new THREE.Mesh(createRoundedBoxGeometry(0.18, 0.22, 0.06, 0.02, 2), goldMat);
  clasp.position.set(0, 0.14, 0.43);
  chestGroup.add(clasp);

  // Hinged open chest lid
  const lidMesh = new THREE.Mesh(
    createRoundedBoxGeometry(1.36, 0.26, 0.82, 0.06, 3),
    chestWoodMat,
  );
  lidMesh.position.set(0, 0.46, -0.52);
  lidMesh.rotation.x = -0.95;
  lidMesh.castShadow = true;
  chestGroup.add(lidMesh);

  // Gleaming treasure pile rising inside the chest as player earns gold
  const pileGroup = new THREE.Group();
  pileGroup.position.set(0, 0.26, 0.02);
  pileGroup.scale.set(1, 0.12, 1);
  const goldMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    goldMat,
  );
  goldMound.scale.set(1.22, 0.48, 0.72);
  pileGroup.add(goldMound);
  for (let i = 0; i < 6; i++) {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      i % 2 === 0 ? emeraldMat : sapphireMat,
    );
    gem.position.set(-0.34 + i * 0.14, 0.14 + (i % 2) * 0.05, ((i * 3) % 5) * 0.04 - 0.08);
    pileGroup.add(gem);
  }
  chestGroup.add(pileGroup);

  const chestHitPos = new THREE.Vector3(0, -0.25, 0.72);

  // Build individual falling 3D item meshes
  const createItemMesh = (item: TreasureTroveItem): THREE.Group => {
    const grp = new THREE.Group();
    if (item.kind === 'coin') {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.065, 24), goldMat);
      coin.rotation.x = Math.PI / 2;
      coin.castShadow = true;
      grp.add(coin);
    } else if (item.kind === 'emerald') {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), emeraldMat);
      gem.scale.set(0.9, 1.25, 0.9);
      gem.castShadow = true;
      grp.add(gem);
    } else if (item.kind === 'sapphire') {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), sapphireMat);
      gem.scale.set(0.95, 1.2, 0.95);
      gem.castShadow = true;
      grp.add(gem);
    } else if (item.kind === 'crown') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.18, 8), goldMat);
      crown.castShadow = true;
      grp.add(crown);
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), rubyMat);
      jewel.position.set(0, 0.02, 0.19);
      grp.add(jewel);
    } else if (item.kind === 'golden_skull') {
      grp.add(createGoldenSkullMesh(goldMat, rubyMat));
    } else {
      grp.add(createTrashMesh(item.kind));
    }
    return grp;
  };

  const activeItems: FallingEntry[] = [];
  const particles: BurstParticle[] = [];
  const hitSphereGeo = new THREE.SphereGeometry(0.38, 10, 10);
  const particleGeo = new THREE.OctahedronGeometry(0.045, 0);

  let spawnCounter = 0;
  let spawnTimer = 0.08;
  let spawningStopped = false;
  let hoveredEntry: FallingEntry | null = null;
  let targetFillRatio = 0.12;
  let chestShakeTimer = 0;

  const spawnBurst = (pos: THREE.Vector3, colorHex: string, count = 16) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(particleGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
      m.position.copy(pos);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.8,
          1.2 + Math.random() * 2.6,
          (Math.random() - 0.5) * 2.4,
        ),
        life: 0.48,
      });
    }
  };

  const spawnItem = () => {
    spawnCounter += 1;
    const item = pickTreasureTroveItem(rng, diffCfg.trashChance, spawnCounter);
    const group = createItemMesh(item);
    const x = -2.35 + rng.next() * 4.7;
    const z = -0.35 + rng.next() * 0.9;
    group.position.set(x, 3.05, z);
    scene.add(group);

    const hitMesh = new THREE.Mesh(hitSphereGeo, new THREE.MeshBasicMaterial({ visible: false }));
    group.add(hitMesh);

    const entry: FallingEntry = {
      item,
      group,
      hitMesh,
      vel: new THREE.Vector3((rng.next() - 0.5) * 0.36, -diffCfg.fallSpeed * (0.9 + rng.next() * 0.25), 0),
      spin: new THREE.Vector3(
        (rng.next() - 0.5) * 2.4,
        (rng.next() - 0.5) * 3.2,
        (rng.next() - 0.5) * 2.4,
      ),
      swayPhase: rng.next() * Math.PI * 2,
      state: 'fall',
      zipT: 0,
      zipStart: new THREE.Vector3(),
    };
    hitMesh.userData = { entry };
    activeItems.push(entry);
  };

  setOnPointerMove(({ raycaster }) => {
    const targets = activeItems.filter((a) => a.state === 'fall').map((a) => a.hitMesh);
    const hits = raycaster.intersectObjects(targets, false);
    hoveredEntry = hits[0] ? ((hits[0].object.userData as { entry?: FallingEntry }).entry ?? null) : null;
    setCursor(hoveredEntry ? 'pointer' : 'default');
  });

  setOnPointerClick(({ raycaster }) => {
    const targets = activeItems.filter((a) => a.state === 'fall').map((a) => a.hitMesh);
    const hits = raycaster.intersectObjects(targets, false);
    const entry = hits[0] ? (hits[0].object.userData as { entry?: FallingEntry }).entry : null;
    if (!entry || entry.state !== 'fall') return;

    if (entry.item.isTrash) {
      entry.state = 'done';
      spawnBurst(entry.group.position, '#ef4444', 18);
      chestShakeTimer = 0.34;
      // Visually eject 3 coins out of the chest on trash penalty
      for (let c = 0; c < 3; c++) {
        const lostCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), goldMat);
        lostCoin.position.copy(chestHitPos);
        scene.add(lostCoin);
        particles.push({
          mesh: lostCoin,
          vel: new THREE.Vector3((c - 1) * 1.4, 2.4 + Math.random() * 0.8, 0.7),
          life: 0.65,
        });
      }
      scene.remove(entry.group);
    } else {
      entry.state = 'zip';
      entry.zipT = 0;
      entry.zipStart.copy(entry.group.position);
      spawnBurst(entry.group.position, entry.item.colorHex, 14);
    }

    callbacks.onHitItem({
      item: entry.item,
      isTrash: entry.item.isTrash,
      pointsDelta: entry.item.points,
    });
  });

  setOnFrame((dt, elapsed) => {
    torchL.intensity = 2.5 + Math.sin(elapsed * 9.2) * 0.35;
    torchR.intensity = 2.5 + Math.cos(elapsed * 8.1) * 0.35;

    // Smooth chest gold mound scale + trash hit shake
    pileGroup.scale.y = THREE.MathUtils.lerp(pileGroup.scale.y, targetFillRatio, Math.min(1, dt * 8));
    if (chestShakeTimer > 0) {
      chestShakeTimer = Math.max(0, chestShakeTimer - dt);
      chestGroup.position.x = chestBasePos.x + Math.sin(elapsed * 58) * 0.09;
      chestGroup.rotation.z = Math.cos(elapsed * 50) * 0.06;
    } else {
      chestGroup.position.x = chestBasePos.x;
      chestGroup.rotation.z = 0;
    }

    // Spawn falling treasures & trash on schedule
    if (!spawningStopped) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnItem();
        spawnTimer = diffCfg.spawnIntervalMs / 1000;
      }
    }

    // Update falling / zipping items
    for (let i = activeItems.length - 1; i >= 0; i--) {
      const entry = activeItems[i];
      if (entry.state === 'fall') {
        entry.vel.y -= 0.28 * dt;
        entry.group.position.x +=
          (entry.vel.x + Math.sin(elapsed * 2.2 + entry.swayPhase) * 0.25) * dt;
        entry.group.position.y += entry.vel.y * dt;
        entry.group.rotation.x += entry.spin.x * dt;
        entry.group.rotation.y += entry.spin.y * dt;
        entry.group.rotation.z += entry.spin.z * dt;
        const goalScale = hoveredEntry === entry ? 1.15 : 1.0;
        entry.group.scale.setScalar(THREE.MathUtils.lerp(entry.group.scale.x, goalScale, dt * 14));

        if (entry.group.position.y < -1.35) {
          entry.state = 'done';
          scene.remove(entry.group);
          activeItems.splice(i, 1);
        }
      } else if (entry.state === 'zip') {
        entry.zipT = Math.min(1, entry.zipT + dt / 0.26);
        entry.group.position.lerpVectors(entry.zipStart, chestHitPos, entry.zipT);
        entry.group.position.y += Math.sin(entry.zipT * Math.PI) * 0.45;
        entry.group.scale.setScalar(1 - entry.zipT * 0.55);
        if (entry.zipT >= 1) {
          entry.state = 'done';
          scene.remove(entry.group);
          activeItems.splice(i, 1);
        }
      } else {
        activeItems.splice(i, 1);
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
        p.vel.y -= 7.2 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += 5 * dt;
      }
    }
  });

  return {
    stopSpawning: () => {
      spawningStopped = true;
    },
    setChestFill: (gold: number) => {
      targetFillRatio = Math.min(1.15, 0.12 + gold / 320);
    },
  };
}
