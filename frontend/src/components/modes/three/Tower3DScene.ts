import * as THREE from 'three';
import type { TowerFloor } from '../../../engine/modeActions';
import {
  createBrushedMetalTextures,
  createRoundedBoxGeometry,
  createSkyscraperWindowTexture,
} from './pbrUtils';
import type { ThreeStageContext } from './ThreeStage';

export interface Tower3DHandle {
  setMovingX: (movingX: number) => void;
  triggerDrop: (params: {
    movingX: number;
    movingWidth: number;
    landed: boolean;
    perfect: boolean;
    newFloor: TowerFloor | null;
  }) => void;
}

const SPAN_WORLD = 4.8;
const FLOOR_H = 0.4;
const FLOOR_DEPTH = 1.15;

function pctToCenterX(xPct: number, wPct: number): number {
  return ((xPct + wPct / 2) / 100 - 0.5) * SPAN_WORLD;
}

function pctToWidth(wPct: number): number {
  return (wPct / 100) * SPAN_WORLD;
}

interface FallingSlice {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

export function mountTower3DScene(
  stage: ThreeStageContext,
  towerFloors: TowerFloor[],
  onClickStage: () => void,
): Tower3DHandle {
  const { scene, camera, setOnFrame, setOnPointerClick, setCursor } = stage;

  const topFloor = towerFloors[towerFloors.length - 1];
  const topY = topFloor.floor * FLOOR_H;

  // Dusk twilight sky getting darker higher up
  const skyFactor = Math.min(1, topFloor.floor / 14);
  const bg = new THREE.Color('#0c172c').lerp(new THREE.Color('#04070f'), skyFactor);
  scene.background = bg;
  scene.fog = new THREE.Fog(bg.getHex(), 9, 28);

  camera.fov = 39;
  camera.updateProjectionMatrix();
  const baseCamY = topY + 2.35;
  camera.position.set(0.35, baseCamY, 6.4);
  camera.lookAt(0, topY + 0.45, 0);

  // Evening architectural lighting
  scene.add(new THREE.AmbientLight('#93c5fd', 0.42));
  const duskSun = new THREE.DirectionalLight('#fdba74', 1.55);
  duskSun.position.set(-5.5, topY + 6.5, 4.2);
  duskSun.castShadow = true;
  duskSun.shadow.mapSize.set(1024, 1024);
  scene.add(duskSun);

  const cityRim = new THREE.DirectionalLight('#60a5fa', 0.85);
  cityRim.position.set(4.5, topY + 3, -4);
  scene.add(cityRim);

  // Distant dark city skyline silhouettes for scale
  const skylineMat = new THREE.MeshStandardMaterial({
    color: '#0b1322',
    roughness: 0.85,
    metalness: 0.25,
  });
  for (let i = 0; i < 14; i++) {
    const sx = -10 + i * 1.55;
    if (Math.abs(sx) < 2.2) continue;
    const h = 2.5 + ((i * 37) % 6) * 0.9;
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(0.95, h, 1.1), skylineMat);
    bldg.position.set(sx, h / 2 - 0.5, -5.5 - (i % 3) * 1.4);
    scene.add(bldg);
  }

  // Concrete urban plaza foundation + glowing architectural spotlights
  const groundMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.88, metalness: 0.1 });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 22), groundMat);
  ground.position.set(0, -0.25, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  const plinthMetal = createBrushedMetalTextures('#334155', 2, 1);
  const plinth = new THREE.Mesh(
    createRoundedBoxGeometry(3.5, 0.26, 1.8, 0.04, 2),
    new THREE.MeshStandardMaterial({
      map: plinthMetal.map,
      roughnessMap: plinthMetal.roughnessMap,
      roughness: 0.45,
      metalness: 0.75,
    }),
  );
  plinth.position.set(0, 0.13, 0);
  plinth.receiveShadow = true;
  scene.add(plinth);

  // Glass-and-steel skyscraper floor builder
  const buildFloorMesh = (fl: TowerFloor) => {
    const w = pctToWidth(fl.width);
    const cx = pctToCenterX(fl.x, fl.width);
    const y = fl.floor * FLOOR_H;

    const facadeTex = createSkyscraperWindowTexture(fl.hue, fl.floor + 3);
    const floorMat = new THREE.MeshPhysicalMaterial({
      map: facadeTex,
      roughness: 0.18,
      metalness: 0.32,
      clearcoat: 0.82,
      clearcoatRoughness: 0.12,
      emissive: fl.perfect ? '#f59e0b' : fl.hue,
      emissiveMap: facadeTex,
      emissiveIntensity: fl.perfect ? 0.55 : 0.28,
    });

    const slab = new THREE.Mesh(
      createRoundedBoxGeometry(w, FLOOR_H * 0.94, FLOOR_DEPTH, 0.025, 2),
      floorMat,
    );
    slab.position.set(cx, y, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    scene.add(slab);
    return slab;
  };

  for (const fl of towerFloors) {
    buildFloorMesh(fl);
  }

  // Crane truss + trolley + swaying hook carrying the active floor module
  const cranePivot = new THREE.Group();
  cranePivot.position.set(0, topY + FLOOR_H * 1.1, 0);
  scene.add(cranePivot);

  const craneBoomMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.42,
    metalness: 0.65,
  });
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 0.16), craneBoomMat);
  craneBoom.position.set(0, 1.55, 0);
  craneBoom.castShadow = true;
  cranePivot.add(craneBoom);

  const movingGroup = new THREE.Group();
  movingGroup.position.set(pctToCenterX(topFloor.x, topFloor.width), 0, 0);
  cranePivot.add(movingGroup);

  const trolley = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.16, 0.26),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.82 }),
  );
  trolley.position.set(0, 1.48, 0);
  movingGroup.add(trolley);

  const hookBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.14, 0.14),
    craneBoomMat,
  );
  hookBlock.position.set(0, 0.56, 0);
  movingGroup.add(hookBlock);

  const cableMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.25 });
  const cableGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8);
  for (const cx of [-0.07, 0.07]) {
    const cable = new THREE.Mesh(cableGeo, cableMat);
    cable.position.set(cx, 1.02, 0);
    movingGroup.add(cable);
  }

  const nextW = pctToWidth(topFloor.width);
  const nextHue = topFloor.hue;
  const movingTex = createSkyscraperWindowTexture(nextHue, topFloor.floor + 9);
  const movingMat = new THREE.MeshPhysicalMaterial({
    map: movingTex,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 0.85,
    emissive: nextHue,
    emissiveMap: movingTex,
    emissiveIntensity: 0.35,
  });
  const movingBlock = new THREE.Mesh(
    createRoundedBoxGeometry(nextW, FLOOR_H * 0.94, FLOOR_DEPTH, 0.025, 2),
    movingMat,
  );
  movingBlock.castShadow = true;
  movingGroup.add(movingBlock);

  // Corner sling cables from hook to module
  for (const sx of [-nextW * 0.36, nextW * 0.36]) {
    const sling = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.44, 6), cableMat);
    sling.position.set(sx * 0.5, 0.34, 0);
    sling.rotation.z = sx > 0 ? -0.42 : 0.42;
    movingGroup.add(sling);
  }

  const fallingSlices: FallingSlice[] = [];
  let shockwave: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number } | null = null;
  let camGoalY = baseCamY;
  let dropped = false;

  setCursor('pointer');
  setOnPointerClick(() => {
    if (!dropped) onClickStage();
  });

  setOnFrame((dt, elapsed) => {
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, camGoalY, Math.min(1, dt * 4.5));
    camera.lookAt(0, camera.position.y - 1.9, 0);
    if (!dropped) {
      movingGroup.rotation.z = Math.sin(elapsed * 2.8) * 0.016;
    }

    if (shockwave) {
      shockwave.life -= dt;
      if (shockwave.life <= 0) {
        scene.remove(shockwave.mesh);
        shockwave.mat.dispose();
        shockwave = null;
      } else {
        const s = 1 + (0.6 - shockwave.life) * 4.5;
        shockwave.mesh.scale.set(s, s, 1);
        shockwave.mat.opacity = Math.max(0, shockwave.life / 0.6);
      }
    }

    for (let i = fallingSlices.length - 1; i >= 0; i--) {
      const f = fallingSlices[i];
      f.life -= dt;
      if (f.life <= 0) {
        scene.remove(f.mesh);
        (f.mesh.material as THREE.Material).dispose();
        fallingSlices.splice(i, 1);
      } else {
        f.vel.y -= 11.5 * dt;
        f.mesh.position.addScaledVector(f.vel, dt);
        f.mesh.rotation.x += f.rotVel.x * dt;
        f.mesh.rotation.z += f.rotVel.z * dt;
      }
    }
  });

  return {
    setMovingX: (movingX: number) => {
      if (dropped) return;
      movingGroup.position.x = pctToCenterX(movingX, topFloor.width);
    },
    triggerDrop: ({ movingX, movingWidth, landed, perfect, newFloor }) => {
      if (dropped) return;
      dropped = true;
      movingGroup.visible = false;
      setCursor('default');

      if (!landed || !newFloor) {
        const missMesh = new THREE.Mesh(
          createRoundedBoxGeometry(pctToWidth(movingWidth), FLOOR_H * 0.92, FLOOR_DEPTH, 0.02, 2),
          movingMat.clone(),
        );
        missMesh.position.set(pctToCenterX(movingX, movingWidth), topY + FLOOR_H, 0);
        scene.add(missMesh);
        fallingSlices.push({
          mesh: missMesh,
          vel: new THREE.Vector3(movingX > topFloor.x ? 1.5 : -1.5, -0.4, 0.35),
          rotVel: new THREE.Vector3(1.6, 0, movingX > topFloor.x ? -3.4 : 3.4),
          life: 1.4,
        });
        return;
      }

      buildFloorMesh(newFloor);
      camGoalY = newFloor.floor * FLOOR_H + 2.35;

      if (perfect) {
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#fbbf24',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.88, 36), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pctToCenterX(newFloor.x, newFloor.width), newFloor.floor * FLOOR_H, 0);
        scene.add(ring);
        shockwave = { mesh: ring, mat: ringMat, life: 0.6 };
      } else {
        const rightDiff = movingX + movingWidth - (topFloor.x + topFloor.width);
        const leftDiff = topFloor.x - movingX;
        const cutPct = Math.max(rightDiff, leftDiff);
        if (cutPct > 1.5) {
          const isRight = rightDiff >= leftDiff;
          const sliceX = isRight ? topFloor.x + topFloor.width : movingX;
          const sliceMesh = new THREE.Mesh(
            createRoundedBoxGeometry(pctToWidth(cutPct), FLOOR_H * 0.9, FLOOR_DEPTH, 0.02, 2),
            new THREE.MeshPhysicalMaterial({
              color: newFloor.hue,
              roughness: 0.25,
              metalness: 0.35,
              clearcoat: 0.7,
            }),
          );
          sliceMesh.position.set(pctToCenterX(sliceX, cutPct), newFloor.floor * FLOOR_H, 0);
          scene.add(sliceMesh);
          fallingSlices.push({
            mesh: sliceMesh,
            vel: new THREE.Vector3(isRight ? 1.4 : -1.4, 0.4, 0.3),
            rotVel: new THREE.Vector3(0.9, 0, isRight ? -3.8 : 3.8),
            life: 1.25,
          });
        }
      }
    },
  };
}
