import * as THREE from 'three';
import type { AlchemistSynthesisPuzzle } from '../../../engine/modeActions';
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

  scene.background = new THREE.Color('#0c1210');
  scene.fog = new THREE.Fog('#0c1210', 5, 13);

  camera.fov = 38;
  camera.updateProjectionMatrix();
  camera.position.set(0, 1.85, 3.35);
  camera.lookAt(0, 0.52, 0);

  // Lab lighting
  scene.add(new THREE.AmbientLight('#94a3b8', 0.72));

  const mainLight = new THREE.DirectionalLight('#fef3c7', 1.35);
  mainLight.position.set(2.2, 4, 2.5);
  mainLight.castShadow = true;
  scene.add(mainLight);

  const burnerLight = new THREE.PointLight('#f97316', 2.4, 5);
  burnerLight.position.set(0, 0.35, 0.35);
  scene.add(burnerLight);

  const liquidGlow = new THREE.PointLight('#6366f1', 1.4, 4);
  liquidGlow.position.set(0, 0.85, 0.25);
  scene.add(liquidGlow);

  // Dark slate lab bench
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(7, 0.14, 3.6),
    new THREE.MeshStandardMaterial({ color: '#171c22', roughness: 0.75, metalness: 0.18 }),
  );
  bench.position.set(0, -0.07, 0);
  bench.receiveShadow = true;
  scene.add(bench);

  // Burner stand + flickering 3D flame
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.3 }),
  );
  stand.position.set(0, 0.06, 0);
  scene.add(stand);

  const flameMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.9 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), flameMat);
  flame.position.set(0, 0.24, 0);
  scene.add(flame);

  // Central glass crucible / reactor vessel
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#e2e8f0',
    transparent: true,
    opacity: 0.28,
    roughness: 0.08,
    metalness: 0.1,
  });

  const vessel = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 20), glassMat);
  vessel.position.set(0, 0.76, 0);
  scene.add(vessel);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.38, 18), glassMat);
  neck.position.set(0, 1.24, 0);
  scene.add(neck);

  // Inner glowing liquid core
  const liquidMat = new THREE.MeshStandardMaterial({
    color: '#6366f1',
    emissive: '#6366f1',
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const liquidCore = new THREE.Mesh(new THREE.SphereGeometry(0.37, 20, 16), liquidMat);
  liquidCore.position.set(0, 0.71, 0);
  scene.add(liquidCore);

  // Pour stream mesh (visible while a flask tilts)
  const streamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 });
  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.75, 10), streamMat);
  pourStream.position.set(0, 1.48, 0);
  pourStream.visible = false;
  scene.add(pourStream);

  // 3 Interactive 3D Reagent Flasks
  const flasks: FlaskEntry[] = [];
  const hitMeshes: THREE.Object3D[] = [];
  const flaskPositions: Array<[number, number]> = [
    [-1.45, 0.22],
    [1.45, 0.22],
    [-2.15, -0.15],
  ];

  puzzle.reagents.forEach((reagent, idx) => {
    const [fx, fz] = flaskPositions[idx];
    const homePos = new THREE.Vector3(fx, 0, fz);
    const grp = new THREE.Group();
    grp.position.copy(homePos);
    scene.add(grp);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), glassMat);
    bulb.position.y = 0.22;
    grp.add(bulb);

    const liq = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 16, 12),
      new THREE.MeshStandardMaterial({
        color: reagent.colorHex,
        emissive: reagent.colorHex,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      }),
    );
    liq.position.y = 0.19;
    grp.add(liq);

    const fNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.24, 14), glassMat);
    fNeck.position.y = 0.46;
    grp.add(fNeck);

    // Floating label badge
    const lblCanvas = document.createElement('canvas');
    lblCanvas.width = 256;
    lblCanvas.height = 96;
    const lctx = lblCanvas.getContext('2d');
    if (lctx) {
      lctx.fillStyle = '#0f172a';
      lctx.fillRect(0, 0, 256, 96);
      lctx.strokeStyle = reagent.colorHex;
      lctx.lineWidth = 5;
      lctx.strokeRect(4, 4, 248, 88);
      lctx.fillStyle = '#f8fafc';
      lctx.font = 'bold 22px "Manrope", sans-serif';
      lctx.textAlign = 'center';
      lctx.fillText(reagent.name, 128, 38);
      lctx.fillStyle = '#cbd5e1';
      lctx.font = 'bold 20px "JetBrains Mono", monospace';
      const dtStr = `${reagent.deltaTemp >= 0 ? '+' : ''}${reagent.deltaTemp}°`;
      const dpStr = `${reagent.deltaPressure >= 0 ? '+' : ''}${reagent.deltaPressure} атм`;
      lctx.fillText(`${dtStr} / ${dpStr}`, 128, 72);
    }
    const lblTex = new THREE.CanvasTexture(lblCanvas);
    lblTex.colorSpace = THREE.SRGBColorSpace;
    const lblPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.26),
      new THREE.MeshBasicMaterial({ map: lblTex }),
    );
    lblPlane.position.set(0, 0.78, 0);
    grp.add(lblPlane);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.9, 0.52),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 0.4;
    hit.userData = { reagentIndex: idx };
    grp.add(hit);
    hitMeshes.push(hit);

    flasks.push({ index: idx, group: grp, homePos, colorHex: reagent.colorHex, hitMesh: hit });
  });

  // Rising bubbles inside crucible
  const bubbles: Array<{ mesh: THREE.Mesh; speed: number; angle: number }> = [];
  const bGeo = new THREE.SphereGeometry(0.025, 8, 8);
  const bMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.65 });
  for (let i = 0; i < 14; i++) {
    const bm = new THREE.Mesh(bGeo, bMat);
    const angle = (i / 14) * Math.PI * 2;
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
    // Flicker flame proportional to temperature
    const heatScale = 0.6 + (currentTemp / 100) * 0.9;
    flame.scale.set(1, heatScale + Math.sin(elapsed * 18) * 0.15, 1);
    burnerLight.intensity = 1.6 + (currentTemp / 100) * 1.8 + Math.sin(elapsed * 14) * 0.35;

    // Bubbles rise speed reflects pressure/temp
    const bubbleMult = 0.6 + (currentTemp + currentPressure) / 110;
    for (const b of bubbles) {
      b.mesh.position.y += b.speed * bubbleMult * dt;
      if (b.mesh.position.y > 1.02) {
        b.mesh.position.y = 0.48;
      }
    }

    // Hover lift on idle flasks
    for (const f of flasks) {
      if (pouring && pouring.index === f.index) continue;
      const liftY = !locked && !pouring && hoveredIdx === f.index ? 0.1 : 0;
      f.group.position.lerp(new THREE.Vector3(f.homePos.x, f.homePos.y + liftY, f.homePos.z), dt * 10);
      f.group.rotation.z = THREE.MathUtils.lerp(f.group.rotation.z, 0, dt * 10);
    }

    // Pour animation
    if (pouring) {
      pouring.progress += dt / 0.72;
      const entry = flasks[pouring.index];
      const p = pouring.progress;
      const pourPos = new THREE.Vector3(entry.homePos.x < 0 ? -0.45 : 0.45, 1.48, 0);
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
    pourFlask: (reagentIndex, nextTemp, nextPressure, inZone) => {
      currentTemp = nextTemp;
      currentPressure = nextPressure;
      const reagent = puzzle.reagents[reagentIndex];
      pouring = { index: reagentIndex, progress: 0, colorHex: reagent.colorHex };
      const targetColor = inZone ? '#34d399' : reagent.colorHex;
      liquidMat.color.set(targetColor);
      liquidMat.emissive.set(targetColor);
      liquidMat.emissiveIntensity = inZone ? 1.1 : 0.65;
      liquidGlow.color.set(targetColor);
      const scale = 0.8 + (nextPressure / 100) * 0.36;
      liquidCore.scale.setScalar(scale);
    },
    setOutcome: (success) => {
      locked = true;
      const c = success ? '#34d399' : '#f87171';
      liquidMat.color.set(c);
      liquidMat.emissive.set(c);
      liquidMat.emissiveIntensity = 1.4;
      liquidGlow.color.set(c);
    },
  };
}
