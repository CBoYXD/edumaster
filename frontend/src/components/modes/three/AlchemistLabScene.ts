import * as THREE from 'three';
import type { AlchemistSynthesisPuzzle } from '../../../engine/modeActions';
import {
  createBrushedMetalTextures,
  createRoundedBoxGeometry,
  createWalnutWoodTextures,
} from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface AlchemistLabHandle {
  pourFlask: (reagentIndex: number, nextTemp: number, nextPressure: number, inZone: boolean) => void;
  setOutcome: (success: boolean) => void;
}

interface FlaskEntry {
  index: number;
  group: THREE.Group;
  homePos: THREE.Vector3;
  colorHex: string;
  hitMesh: THREE.Mesh;
}

export function mountAlchemistLabScene(
  stage: ThreeStageContext,
  puzzle: AlchemistSynthesisPuzzle,
  onClickFlask: (reagentIndex: number) => void,
): AlchemistLabHandle {
  const { scene, camera, setOnFrame, setOnPointerMove, setOnPointerClick, setCursor } = stage;

  scene.background = new THREE.Color('#090e0d');
  scene.fog = new THREE.Fog('#090e0d', 5, 12.5);

  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.82, 3.32);
  camera.lookAt(0, 0.56, 0);

  scene.add(new THREE.AmbientLight('#94a3b8', 0.45));

  const mainLight = new THREE.DirectionalLight('#fef3c7', 1.35);
  mainLight.position.set(2.2, 4.2, 2.6);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(1024, 1024);
  scene.add(mainLight);

  const burnerLight = new THREE.PointLight('#fb923c', 2.4, 5.5);
  burnerLight.position.set(0, 0.34, 0.35);
  scene.add(burnerLight);

  const liquidGlow = new THREE.PointLight('#6366f1', 1.7, 4.5);
  liquidGlow.position.set(0, 0.82, 0.35);
  scene.add(liquidGlow);

  // Heavy oak alchemy bench
  const walnut = createWalnutWoodTextures(2.4, 1.8);
  const bench = new THREE.Mesh(
    createRoundedBoxGeometry(7.2, 0.24, 4.4, 0.04, 2),
    new THREE.MeshStandardMaterial({
      map: walnut.map,
      bumpMap: walnut.bumpMap,
      bumpScale: 0.015,
      roughnessMap: walnut.roughnessMap,
      roughness: 0.58,
      metalness: 0.04,
    }),
  );
  bench.position.set(0, -0.12, 0);
  bench.receiveShadow = true;
  scene.add(bench);

  // Brushed brass stand & retort tripod
  const brassTex = createBrushedMetalTextures('#b45309', 1.5, 1.5);
  const brassMat = new THREE.MeshStandardMaterial({
    map: brassTex.map,
    roughnessMap: brassTex.roughnessMap,
    color: '#d97706',
    roughness: 0.24,
    metalness: 0.9,
  });

  // Lab burner & brass ring tripod
  const burnerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.08, 22), brassMat);
  burnerBase.position.set(0, 0.04, 0);
  burnerBase.castShadow = true;
  scene.add(burnerBase);

  const burnerNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.14, 16), brassMat);
  burnerNozzle.position.set(0, 0.14, 0);
  scene.add(burnerNozzle);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 10), brassMat);
    leg.position.set(Math.cos(ang) * 0.26, 0.24, Math.sin(ang) * 0.26);
    leg.castShadow = true;
    scene.add(leg);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 10, 28), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.46, 0);
  scene.add(ring);

  // Layered flickering burner flame (outer orange + inner blue core)
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0.22, 0);
  const outerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.088, 0.26, 16),
    new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.85 }),
  );
  outerFlame.position.y = 0.12;
  flameGroup.add(outerFlame);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.048, 0.16, 14),
    new THREE.MeshBasicMaterial({ color: '#60a5fa', transparent: true, opacity: 0.92 }),
  );
  innerFlame.position.y = 0.08;
  flameGroup.add(innerFlame);
  scene.add(flameGroup);

  // True refractive borosilicate glass material
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#ecfeff',
    roughness: 0.05,
    metalness: 0.02,
    transmission: 0.88,
    ior: 1.47,
    thickness: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });

  // Central Boiling Reaction Retort
  const retortBulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), glassMat);
  retortBulb.position.set(0, 0.78, 0);
  scene.add(retortBulb);

  const retortNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.14, 0.48, 22, 1, true), glassMat);
  retortNeck.position.set(0, 1.32, 0);
  scene.add(retortNeck);

  const retortRim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 10, 24), glassMat);
  retortRim.rotation.x = Math.PI / 2;
  retortRim.position.set(0, 1.56, 0);
  scene.add(retortRim);

  // Luminous swirling potion liquid inside retort
  const liquidMat = new THREE.MeshStandardMaterial({
    color: '#6366f1',
    emissive: '#4f46e5',
    emissiveIntensity: 0.92,
    roughness: 0.16,
  });
  const liquidSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 26, 20, 0, Math.PI * 2, Math.PI * 0.36, Math.PI * 0.64),
    liquidMat,
  );
  liquidSphere.position.set(0, 0.76, 0);
  scene.add(liquidSphere);

  // Brass Analog Pressure Gauge connected beside the retort
  const gaugeGroup = new THREE.Group();
  gaugeGroup.position.set(0.68, 0.96, -0.18);
  gaugeGroup.rotation.y = -0.25;
  scene.add(gaugeGroup);

  const gaugePipe = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.34, -0.02, 0.14),
        new THREE.Vector3(-0.14, 0.05, 0.06),
        new THREE.Vector3(0, -0.05, 0),
      ]),
      14,
      0.018,
      8,
      false,
    ),
    brassMat,
  );
  gaugeGroup.add(gaugePipe);

  const gaugeCasing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 24), brassMat);
  gaugeCasing.rotation.x = Math.PI / 2;
  gaugeGroup.add(gaugeCasing);

  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.15, 24),
    new THREE.MeshBasicMaterial({ color: '#fefce8' }),
  );
  dialFace.position.z = 0.032;
  gaugeGroup.add(dialFace);

  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0, 0.036);
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.12, 0.008),
    new THREE.MeshBasicMaterial({ color: '#dc2626' }),
  );
  needle.position.y = 0.045;
  needlePivot.add(needle);
  gaugeGroup.add(needlePivot);

  // Serpentine glass condenser coil behind right
  const coilPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) {
    const a = i * 0.68;
    coilPts.push(new THREE.Vector3(0.48 + Math.cos(a) * 0.11, 0.36 + i * 0.03, -0.52 + Math.sin(a) * 0.11));
  }
  const coilTube = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 36, 0.022, 10, false),
    glassMat,
  );
  scene.add(coilTube);

  // 3 Interactive Reagent Flasks in foreground
  const flaskPositions = [
    new THREE.Vector3(-1.12, 0.24, 0.34),
    new THREE.Vector3(0.0, 0.24, 0.92),
    new THREE.Vector3(1.12, 0.24, 0.34),
  ];

  const flasks: FlaskEntry[] = [];
  const hitMeshes: THREE.Mesh[] = [];

  puzzle.reagents.forEach((reagent, idx) => {
    const grp = new THREE.Group();
    const home = flaskPositions[idx];
    grp.position.copy(home);
    scene.add(grp);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.21, 0.38, 22), glassMat);
    body.castShadow = true;
    grp.add(body);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.088, 0.16, 18), glassMat);
    neck.position.y = 0.27;
    grp.add(neck);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.01, 8, 18), glassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 0.35;
    grp.add(lip);

    const rLiq = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.185, 0.22, 20),
      new THREE.MeshStandardMaterial({
        color: reagent.colorHex,
        emissive: reagent.colorHex,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      }),
    );
    rLiq.position.y = -0.07;
    grp.add(rLiq);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.65, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitMesh.position.y = 0.08;
    hitMesh.userData = { reagentIndex: idx };
    grp.add(hitMesh);
    hitMeshes.push(hitMesh);

    flasks.push({
      index: idx,
      group: grp,
      homePos: home.clone(),
      colorHex: reagent.colorHex,
      hitMesh,
    });
  });

  // Glowing curved liquid pour stream during pour animation
  const streamMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.88 });
  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.62, 10), streamMat);
  pourStream.position.set(0, 1.38, 0);
  pourStream.visible = false;
  scene.add(pourStream);

  // Rising effervescent vapor bubbles
  const bubbles: Array<{ mesh: THREE.Mesh; speed: number; angle: number }> = [];
  const bubbleGeo = new THREE.SphereGeometry(0.026, 8, 8);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: '#e0e7ff', transparent: true, opacity: 0.75 });
  for (let i = 0; i < 16; i++) {
    const bm = new THREE.Mesh(bubbleGeo, bubbleMat);
    const angle = (i / 16) * Math.PI * 2;
    bm.position.set(Math.cos(angle) * 0.16, 0.5 + (i % 5) * 0.1, Math.sin(angle) * 0.16);
    scene.add(bm);
    bubbles.push({ mesh: bm, speed: 0.25 + (i % 4) * 0.12, angle });
  }

  let hoveredIdx = -1;
  let currentTemp = puzzle.startTemp;
  let currentPressure = puzzle.startPressure;
  let pouring: { index: number; progress: number; colorHex: string } | null = null;
  let locked = false;

  setOnPointerMove(({ raycaster }) => {
    if (locked || pouring) {
      setCursor('default');
      return;
    }
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length > 0) {
      hoveredIdx = (hits[0].object.userData as { reagentIndex?: number }).reagentIndex ?? -1;
      setCursor('pointer');
    } else {
      hoveredIdx = -1;
      setCursor('default');
    }
  });

  setOnPointerClick(({ raycaster }) => {
    if (locked || pouring) return;
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return;
    const idx = (hits[0].object.userData as { reagentIndex?: number }).reagentIndex;
    if (typeof idx === 'number') onClickFlask(idx);
  });

  setOnFrame((dt, elapsed) => {
    // Flicker dual burner flame proportional to temperature
    const heatScale = 0.65 + (currentTemp / 100) * 0.9;
    flameGroup.scale.set(1, heatScale + Math.sin(elapsed * 18) * 0.14, 1);
    burnerLight.intensity = 1.6 + (currentTemp / 100) * 1.8 + Math.sin(elapsed * 14) * 0.35;

    // Smoothly rotate brass analog pressure gauge needle (-2.0 rad .. +2.0 rad)
    const pNorm = Math.max(0, Math.min(1, currentPressure / 120));
    const goalAngle = 2.0 - pNorm * 4.0 + Math.sin(elapsed * 11) * 0.03;
    needlePivot.rotation.z = THREE.MathUtils.lerp(needlePivot.rotation.z, goalAngle, Math.min(1, dt * 8));

    // Bubbles rise speed reflects pressure & temp
    const bubbleMult = 0.6 + (currentTemp + currentPressure) / 110;
    for (const b of bubbles) {
      b.mesh.position.y += b.speed * bubbleMult * dt;
      if (b.mesh.position.y > 1.02) {
        b.mesh.position.y = 0.48;
      }
    }

    for (const f of flasks) {
      if (pouring && pouring.index === f.index) continue;
      const liftY = !locked && !pouring && hoveredIdx === f.index ? 0.11 : 0;
      f.group.position.lerp(new THREE.Vector3(f.homePos.x, f.homePos.y + liftY, f.homePos.z), dt * 10);
      f.group.rotation.z = THREE.MathUtils.lerp(f.group.rotation.z, 0, dt * 10);
    }

    if (pouring) {
      pouring.progress += dt / 0.72;
      const entry = flasks[pouring.index];
      const p = pouring.progress;
      const pourPos = new THREE.Vector3(entry.homePos.x < 0 ? -0.45 : 0.45, 1.5, 0);
      if (p < 0.35) {
        const k = p / 0.35;
        entry.group.position.lerpVectors(entry.homePos, pourPos, k);
        pourStream.visible = false;
      } else if (p < 0.72) {
        entry.group.position.copy(pourPos);
        entry.group.rotation.z = entry.homePos.x < 0 ? -1.15 : 1.15;
        streamMat.color.set(pouring.colorHex);
        pourStream.visible = true;
      } else if (p < 1) {
        const k = (p - 0.72) / 0.28;
        pourStream.visible = false;
        entry.group.position.lerpVectors(pourPos, entry.homePos, k);
        entry.group.rotation.z = THREE.MathUtils.lerp(entry.homePos.x < 0 ? -1.15 : 1.15, 0, k);
      } else {
        pourStream.visible = false;
        entry.group.position.copy(entry.homePos);
        entry.group.rotation.z = 0;
        pouring = null;
      }
    }
  });

  return {
    pourFlask: (reagentIndex: number, nextTemp: number, nextPressure: number, inZone: boolean) => {
      const reagent = puzzle.reagents[reagentIndex];
      if (!reagent) return;
      currentTemp = nextTemp;
      currentPressure = nextPressure;
      pouring = { index: reagentIndex, progress: 0, colorHex: reagent.colorHex };

      const targetColor = inZone ? '#10b981' : reagent.colorHex;
      liquidMat.color.set(targetColor);
      liquidMat.emissive.set(targetColor);
      liquidGlow.color.set(targetColor);
      liquidGlow.intensity = inZone ? 2.4 : 1.55;
    },
    setOutcome: (success: boolean) => {
      locked = true;
      setCursor('default');
      const finalHex = success ? '#10b981' : '#ef4444';
      liquidMat.color.set(finalHex);
      liquidMat.emissive.set(finalHex);
      liquidMat.emissiveIntensity = 1.45;
      liquidGlow.color.set(finalHex);
      liquidGlow.intensity = 2.8;
    },
  };
}
