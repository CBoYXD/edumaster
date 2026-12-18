import { digitSprite, padColor, padColors, type DuelPad } from './duelPad';
import { vault } from './interiors';
import { dustField, softLight } from './atmosphere';
import * as THREE from 'three';
import {
  pickTreasureTroveItem,
  TREASURE_TROVE_DIFFICULTY,
  type TreasureTroveItem,
} from '../../../engine/modeActions';
import { createRng } from '../../../engine/prng';
import type { ModeDifficulty } from '../../../types/curriculum';
import { createRoundedBoxGeometry, contactShadow, surfaceMaps } from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface TreasureVaultHandle {
  start: () => void;
  stopSpawning: () => void;
  highlightRewards: () => void;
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
  jaw.position.set(0, -0.1, 0.04);
  jaw.castShadow = true;
  grp.add(jaw);

  // Ruby insets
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
    const foot = new THREE.Mesh(createRoundedBoxGeometry(0.3, 0.12, 0.18, 0.04, 2), bootMat);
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
    onTick: (seconds: number) => void;
    duel?: () => DuelPad;
    onHitItem: (ev: TreasureTapEvent) => void;
  },
): TreasureVaultHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;
  const diffCfg = TREASURE_TROVE_DIFFICULTY[config.difficulty];
  const rng = createRng(config.seed ^ (config.roundIndex * 5381 + 0x7a3e));

  const room = vault(scene);
  const dust = dustField(scene, 'vault');

  camera.fov = 41;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.28, 5.8);
  camera.lookAt(0, 0.82, 0);

  scene.add(new THREE.AmbientLight('#ffe1b1', 0.2));
  const overhead = new THREE.DirectionalLight('#ffe7c1', 1.22);
  overhead.position.set(-2.6, 5.2, 3.6);
  overhead.intensity = 0.87;
  Object.assign(overhead.shadow.camera, {
    left: -3.8,
    right: 3.8,
    top: 3.3,
    bottom: -3.3,
    near: 0.15,
    far: 16,
  });
  overhead.shadow.camera.updateProjectionMatrix();
  overhead.shadow.radius = 3;
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(1024, 1024);
  overhead.shadow.normalBias = 0.018;
  scene.add(overhead);

  const torchL = new THREE.PointLight('#fb923c', 2.6, 8);
  torchL.position.set(-2.58, 1.1, -0.51);
  scene.add(torchL);

  const torchR = new THREE.PointLight('#fb923c', 2.6, 8);
  torchR.position.set(2.58, 1.1, -0.51);
  scene.add(torchR);

  const rim = new THREE.DirectionalLight('#38e7ff', 0.77);
  rim.position.set(-1, 2, -4);
  scene.add(rim);
  const flicker = [-1, 1].map((side) => {
    const flame = softLight('#ff8b17', 2.7, 0.54);
    flame.position.set(side * 2.58, 0.92, -0.45);
    scene.add(flame);
    return flame;
  });

  // Shared materials for collectibles and chest trim
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffb63e',
    metalness: 0.89,
    roughness: 0.226,
    envMapIntensity: 1.08,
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
    flatShading: true,
    ior: 1.58,
    thickness: 0.45,
    clearcoat: 1,
    emissive: '#09dd81',
    emissiveIntensity: 0.5,
  });
  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.05,
    metalness: 0.04,
    flatShading: true,
    ior: 1.62,
    thickness: 0.45,
    clearcoat: 1,
    emissive: '#0393ef',
    emissiveIntensity: 0.55,
  });

  // Open chest and animated contents.
  const chestGroup = new THREE.Group();
  const chestBasePos = new THREE.Vector3(0, -0.58, 0.46);
  chestGroup.position.copy(chestBasePos);
  scene.add(chestGroup);

  contactShadow(scene, 0, -0.876, 0.46, 1.51, 1.1);
  const gleam = new THREE.PointLight('#ffa330', 0.7, 1.65);
  gleam.position.set(0, 0.044, 0.66);
  scene.add(gleam);
  const chestWoodMat = new THREE.MeshStandardMaterial({
    ...surfaceMaps('fine_grained_wood', 0.53, 0.96),
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: '#eea681',
    roughness: 0.78,
    metalness: 0.06,
  });

  const fabric = document.createElement('canvas');
  fabric.width = fabric.height = 128;
  const quilt = fabric.getContext('2d')!;
  const pattern = quilt.createRadialGradient(64, 64, 0, 64, 64, 90);
  pattern.addColorStop(0, '#fff');
  pattern.addColorStop(0.52, '#bbb');
  pattern.addColorStop(0.73, '#444');
  quilt.fillStyle = pattern;
  quilt.fillRect(0, 0, 128, 128);
  quilt.strokeStyle = '#333';
  quilt.lineWidth = 4;
  quilt.strokeRect(0, 0, 128, 128);
  const cloth = new THREE.CanvasTexture(fabric);
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  cloth.repeat.set(9, 5);
  cloth.rotation = Math.PI / 4;
  const liner = new THREE.MeshPhysicalMaterial({
    map: cloth,
    bumpMap: cloth,
    bumpScale: 0.014,
    color: '#621017',
    roughness: 0.91,
    sheen: 0.72,
    sheenColor: '#a62b23',
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#ad601d',
    metalness: 0.77,
    roughness: 0.33,
  });
  const shade = new THREE.MeshStandardMaterial({ color: '#1f0d0a', roughness: 0.6 });
  const inset = new THREE.Mesh(createRoundedBoxGeometry(1.21, 0.04, 0.7, 0.015, 2), liner);
  inset.position.set(0, 0.284, 0);
  chestGroup.add(inset);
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
    strap.material = trimMat;
    for (const x of [-0.043, 0.043]) {
      const bevel = new THREE.Mesh(createRoundedBoxGeometry(0.009, 0.52, 0.018, 0.003, 1), goldMat);
      bevel.position.set(bx + x, 0, 0.432);
      chestGroup.add(bevel);
    }
    chestGroup.add(strap);
  }
  for (const y of [-0.109, 0.052, 0.205]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.009, 0.006), shade);
    seam.position.set(0, y, 0.42);
    chestGroup.add(seam);
  }
  const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.144, 0.144, 0.068, 8), trimMat);
  clasp.rotation.x = Math.PI / 2;
  clasp.position.set(0, 0.14, 0.43);
  chestGroup.add(clasp);
  for (const y of [-0.24, 0.245]) {
    const trim = new THREE.Mesh(createRoundedBoxGeometry(1.4, 0.055, 0.89, 0.012, 2), goldMat);
    trim.position.y = y;
    chestGroup.add(trim);
  }
  const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.093), rubyMat);
  heart.position.set(0, 0.145, 0.48);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.109, 0.013, 8, 24), goldMat);
  bezel.position.set(0, 0.14, 0.467);
  chestGroup.add(bezel);
  const relief = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.009, 6, 8), goldMat);
  relief.scale.set(1, 0.74, 1);
  for (const x of [-0.35, -0.21, 0.21, 0.35]) {
    const link = relief.clone();
    link.position.set(x, 0.04, 0.428);
    chestGroup.add(link);
  }
  chestGroup.add(heart);
  const light = softLight('#ffa621', 1.55, 0.9);
  light.position.set(0, 0.44, 0.21);
  chestGroup.add(light);
  const rivet = new THREE.SphereGeometry(0.025, 8, 6);
  for (const x of [-0.52, 0.52])
    for (const y of [-0.15, 0, 0.15]) {
      const stud = new THREE.Mesh(rivet, goldMat);
      stud.position.set(x, y, 0.43);
      chestGroup.add(stud);
    }

  // Hinged open chest lid
  const lidMesh = new THREE.Mesh(createRoundedBoxGeometry(1.36, 0.26, 0.82, 0.06, 3), chestWoodMat);
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.31, -0.41);
  lidMesh.position.set(0, 0.13, 0.41);
  hinge.rotation.x = -1.94;
  chestGroup.add(hinge);
  const lining = inset.clone();
  lining.position.set(0, -0.132, 0);
  lidMesh.add(lining);
  lidMesh.castShadow = true;
  hinge.add(lidMesh);
  for (const z of [-0.329, 0.329]) {
    const rail = new THREE.Mesh(createRoundedBoxGeometry(1.32, 0.032, 0.023, 0.009, 2), goldMat);
    rail.position.set(0, -0.157, z);
    lidMesh.add(rail);
  }
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.111, 0.017, 8, 28), trimMat);
    grip.position.set(side * 0.689, -0.006, 0);
    grip.rotation.y = side * 0.55;
    chestGroup.add(grip);
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.008, 8, 4), goldMat);
    inlay.rotation.x = Math.PI / 2;
    inlay.scale.x = 1.55;
    inlay.position.set(side * 0.142, -0.156, 0);
    lidMesh.add(inlay);
  }
  const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.129), goldMat);
  medallion.position.set(0, -0.16, 0);
  medallion.scale.set(1, 0.42, 1.42);
  lidMesh.add(medallion);
  for (const x of [-0.52, 0.52]) {
    const buckle = new THREE.Mesh(createRoundedBoxGeometry(0.102, 0.28, 0.85, 0.016, 2), goldMat);
    buckle.position.x = x;
    lidMesh.add(buckle);
  }

  // Gleaming treasure pile rising inside the chest as player earns gold
  const pileGroup = new THREE.Group();
  pileGroup.position.set(0, 0.293, 0.02);
  pileGroup.scale.set(1, 0.12, 1);
  const goldMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    goldMat,
  );
  goldMound.scale.set(1.13, 0.37, 0.63);
  pileGroup.add(goldMound);
  for (let i = 0; i < 6; i++) {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      i % 2 === 0 ? emeraldMat : sapphireMat,
    );
    gem.position.set(-0.34 + i * 0.14, 0.14 + (i % 2) * 0.05, ((i * 3) % 5) * 0.04 - 0.08);
    pileGroup.add(gem);
  }
  const coinGeo = new THREE.CylinderGeometry(0.077, 0.077, 0.022, 18);
  const coins = new THREE.InstancedMesh(coinGeo, goldMat, 175);
  const details = createRng(26);
  const temp = new THREE.Object3D();
  for (let n = 0; n < coins.count; n++) {
    const a = details.next() * Math.PI * 2;
    const r = Math.sqrt(details.next());
    temp.position.set(
      Math.cos(a) * r * 0.53,
      0.077 + 0.205 * (1 - r * r) + 0.03 * details.next(),
      Math.sin(a) * r * 0.305,
    );
    temp.rotation.set((details.next() - 0.5) * 1.24, a, (details.next() - 0.5) * 1.24);
    temp.updateMatrix();
    coins.setMatrixAt(n, temp.matrix);
  }
  pileGroup.add(coins);
  chestGroup.add(pileGroup);

  const chestHitPos = new THREE.Vector3(0, -0.25, 0.72);

  // Build individual falling 3D item meshes
  const createItemMesh = (item: TreasureTroveItem): THREE.Group => {
    const grp = new THREE.Group();
    if (!item.isTrash) grp.add(softLight(item.colorHex, 1.04, 0.78));
    if (item.kind === 'coin') {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.065, 24), goldMat);
      coin.rotation.x = Math.PI / 2;
      coin.castShadow = true;
      grp.add(coin);
      for (const side of [-1, 1]) {
        const lip = new THREE.Mesh(new THREE.TorusGeometry(0.187, 0.016, 6, 32), goldMat);
        lip.position.z = 0.034 * side;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.138), goldMat);
        star.scale.set(0.72, 1, 0.35);
        star.position.z = 0.035 * side;
        grp.add(lip, star);
      }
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
      for (let i = 0; i < 6; i++) {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.094, 0.2, 4), goldMat);
        tip.position.set(
          0.184 * Math.cos((i * Math.PI) / 3),
          0.165,
          0.184 * Math.sin((i * Math.PI) / 3),
        );
        grp.add(tip);
      }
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
  // The room and the torches are alive while the player reads the rules.
  // Only the player's explicit start advances the challenge clock.
  let playing = false;
  let playTime = 0;
  let hoveredEntry: FallingEntry | null = null;
  let targetFillRatio = 0.55;
  let bounce = 0;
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

  const halfField = () => Math.max(0.5, Math.min(3.45, 1.93 * camera.aspect - 0.35));
  const templates = new Map<string, THREE.Group>();
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const lostCoinGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14);
  stage.onDispose(() => {
    for (const template of templates.values())
      template.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          obj.geometry.dispose();
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
    hitSphereGeo.dispose();
    hitMat.dispose();
    particleGeo.dispose();
    lostCoinGeo.dispose();
  });
  let highlight = false;
  const halo = softLight('#ffac21', 1.5, 1.08);
  stage.onDispose(() => {
    halo.material.map?.dispose();
    halo.material.dispose();
  });
  const spawnItem = () => {
    spawnCounter += 1;
    const item = pickTreasureTroveItem(rng, diffCfg.trashChance, spawnCounter);
    const template = templates.get(item.kind) ?? createItemMesh(item);
    templates.set(item.kind, template);
    const group = template.clone();
    if (highlight && !item.isTrash) group.add(halo.clone());
    const x = (rng.next() * 2 - 1) * halfField();
    const z = -0.35 + rng.next() * 0.9;
    group.position.set(x, 3.35, z);
    scene.add(group);

    const hitMesh = new THREE.Mesh(hitSphereGeo, hitMat);
    group.add(hitMesh);

    const entry: FallingEntry = {
      item,
      group,
      hitMesh,
      vel: new THREE.Vector3(
        (rng.next() - 0.5) * 0.36,
        -diffCfg.fallSpeed * (0.9 + rng.next() * 0.25),
        0,
      ),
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
    hoveredEntry = hits[0]
      ? ((hits[0].object.userData as { entry?: FallingEntry }).entry ?? null)
      : null;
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
        const lostCoin = new THREE.Mesh(lostCoinGeo, goldMat);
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

  let hover = -1;
  const jewels = callbacks.duel
    ? padColors.map((color, i) => {
        const gem = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.34, 0),
          new THREE.MeshStandardMaterial({
            color,
            flatShading: true,
            metalness: 0.54,
            roughness: 0.16,
            emissive: color,
            emissiveIntensity: 0.17,
          }),
        );
        const group = new THREE.Group();
        const digit = digitSprite(i, 0.35);
        digit.position.set(0, -0.51, 0.13);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), hitMat);
        hit.position.y = -0.1;
        hit.userData.slot = i;
        group.add(gem, digit, softLight(color, 1.7, 0.74), hit);
        scene.add(group);
        return { group, gem, digit, hit };
      })
    : [];
  let collected = '';
  let fly = 0;
  if (callbacks.duel) {
    const targets = jewels.map((j) => j.hit);
    const locate = (ray: THREE.Raycaster) =>
      ray.intersectObjects(targets, false)[0]?.object.userData.slot ?? -1;
    setOnPointerMove(({ raycaster }) => {
      hover = locate(raycaster);
      setCursor(hover >= 0 ? 'pointer' : 'default');
    });
    setOnPointerClick(({ raycaster }) => {
      const i = locate(raycaster);
      if (i !== -1) callbacks.duel?.().pick(i);
    });
  }
  setOnFrame((dt, elapsed) => {
    if (playing) {
      playTime += dt;
      callbacks.onTick(playTime);
    }
    if (callbacks.duel) {
      const pad = callbacks.duel();
      const compact = camera.aspect < 1.32;
      const picked = pad.picked;
      const success = picked !== -1 && pad.choices[picked].state === 'correct';
      if (success && pad.roundId !== collected) {
        collected = pad.roundId;
        fly = 0;
        targetFillRatio = Math.min(1.1, targetFillRatio + 0.15);
        bounce = 1;
        spawnBurst(jewels[picked].group.position, padColors[picked]);
      }
      if (success) fly = Math.min(1, fly + dt * 1.7);
      jewels.forEach(({ group, gem, digit }, i) => {
        const x = compact
          ? (i % 2 ? 1 : -1) * Math.min(1.1, camera.aspect)
          : (i - 1.5) * Math.min(1.58, camera.aspect);
        const y = (compact ? (i < 2 ? 2.27 : 1.03) : 1.56) + 0.075 * Math.sin(elapsed * 2.2 + i);
        group.position.set(x, y, 0.15);
        const color = padColor(pad, i);
        gem.material.color.set(color);
        gem.material.emissive.set(color);
        digit.material.color.set(color);
        gem.rotation.set(0.24, elapsed + i, 0.12);
        const scale = hover === i || pad.hovered === i ? 1.17 : 1;
        group.scale.setScalar(scale);
        if (success && i === picked) {
          group.position.lerp(chestHitPos, fly);
          group.scale.multiplyScalar(1 - fly);
        }
      });
    }
    room(stage.reducedMotion ? 0 : elapsed);
    bounce = Math.max(0, bounce - dt * 2.6);
    hinge.rotation.x = -1.94 - 0.22 * Math.sin(Math.PI * bounce);
    camera.position.x = stage.reducedMotion ? 0 : Math.sin(elapsed * 0.49) * 0.16;
    camera.lookAt(0, 0.82, 0);
    dust(elapsed);
    light.material.opacity = 0.88 + 0.13 * Math.sin(elapsed * 4);
    gleam.intensity = 0.83 + 0.14 * Math.sin(elapsed * 4);
    flicker.forEach((flame, i) => {
      flame.material.opacity = 0.45 + 0.09 * Math.sin(elapsed * 10 + i);
    });
    torchL.intensity = 9.5 + Math.sin(elapsed * 9.2) * 1.05;
    torchR.intensity = 9.5 + Math.cos(elapsed * 8.1) * 1.05;

    // Smooth chest gold mound scale + trash hit shake
    pileGroup.scale.y = THREE.MathUtils.lerp(
      pileGroup.scale.y,
      targetFillRatio,
      Math.min(1, dt * 8),
    );
    if (chestShakeTimer > 0) {
      chestShakeTimer = Math.max(0, chestShakeTimer - dt);
      chestGroup.position.x = chestBasePos.x + Math.sin(elapsed * 58) * 0.09;
      chestGroup.rotation.z = Math.cos(elapsed * 50) * 0.06;
    } else {
      chestGroup.position.x = chestBasePos.x;
      chestGroup.rotation.z = 0;
    }

    // Spawn falling treasures & trash on schedule
    if (playing) {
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
        entry.group.position.x = THREE.MathUtils.clamp(
          entry.group.position.x,
          -halfField(),
          halfField(),
        );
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
        if (p.mesh.material !== goldMat) (p.mesh.material as THREE.Material).dispose();
        particles.splice(i, 1);
      } else {
        p.vel.y -= 7.2 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += 5 * dt;
      }
    }
  });

  return {
    start() {
      playing = !callbacks.duel;
    },
    highlightRewards() {
      if (highlight) return;
      highlight = true;
      for (const entry of activeItems) if (!entry.item.isTrash) entry.group.add(halo.clone());
    },
    stopSpawning: () => {
      playing = false;
    },
    setChestFill: (gold: number) => {
      bounce = 1;
      targetFillRatio = Math.min(1.38, 0.55 + gold / 290);
    },
  };
}
