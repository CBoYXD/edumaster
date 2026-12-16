import * as THREE from 'three';
import type { TowerFloor } from '../../../engine/modeActions';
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
const FLOOR_H = 0.36;
const FLOOR_DEPTH = 1.1;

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

  // Altitude-reactive sky color
  const altitudeT = Math.min(1, topFloor.floor / 10);
  const skyColor = new THREE.Color('#141b33').lerp(new THREE.Color('#090b18'), altitudeT);
  scene.background = skyColor;
  scene.fog = new THREE.Fog(skyColor.getHex(), 8, 22);

  camera.fov = 40;
  camera.updateProjectionMatrix();
  const targetCamY = topY + 2.25;
  camera.position.set(2.3, targetCamY, 5.4);
  camera.lookAt(0, topY + 0.35, 0);

  // Lighting
  scene.add(new THREE.AmbientLight('#b8c7e8', 0.9));
  const sun = new THREE.DirectionalLight('#fef3c7', 1.6);
  sun.position.set(3.5, topY + 6, 4.2);
  sun.castShadow = true;
  scene.add(sun);

  const fillLight = new THREE.PointLight('#6366f1', 1.4, 12);
  fillLight.position.set(-3.2, topY + 2.5, 2.5);
  scene.add(fillLight);

  // Ground pad
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: '#0f1422', roughness: 0.9 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -FLOOR_H * 0.5;
  ground.receiveShadow = true;
  scene.add(ground);

  // Rival silhouette tower in background
  const rivalMat = new THREE.MeshStandardMaterial({
    color: '#1e253d',
    roughness: 0.8,
    metalness: 0.15,
  });
  const rivalHeight = Math.max(1.2, (topFloor.floor + 1) * FLOOR_H * 0.85);
  const rivalTower = new THREE.Mesh(new THREE.BoxGeometry(1.4, rivalHeight, 1.0), rivalMat);
  rivalTower.position.set(3.4, rivalHeight / 2 - FLOOR_H * 0.5, -3.5);
  scene.add(rivalTower);

  // Stylized floating clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.95,
    transparent: true,
    opacity: 0.5,
  });
  for (let c = 0; c < 4; c++) {
    const cloud = new THREE.Mesh(new THREE.BoxGeometry(1.4 + (c % 2) * 0.6, 0.22, 0.5), cloudMat);
    cloud.position.set(-3.5 + c * 2.4, topY + 1.1 + (c % 2) * 0.7, -3.2 - c * 0.6);
    scene.add(cloud);
  }

  // Stacked floors
  const buildFloorMesh = (fl: TowerFloor) => {
    const w = pctToWidth(fl.width);
    const mat = new THREE.MeshStandardMaterial({
      color: fl.hue,
      roughness: 0.35,
      metalness: 0.2,
      emissive: fl.perfect ? '#f5b73b' : '#000000',
      emissiveIntensity: fl.perfect ? 0.12 : 0,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, FLOOR_H * 0.92, FLOOR_DEPTH), mat);
    mesh.position.set(pctToCenterX(fl.x, fl.width), fl.floor * FLOOR_H, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  for (const fl of towerFloors) {
    buildFloorMesh(fl);
  }

  // Overhead crane rail + moving block
  const activeY = topY + FLOOR_H * 1.65;
  const craneRail = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.08, 0.12),
    new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.75, roughness: 0.3 }),
  );
  craneRail.position.set(0, activeY + 0.95, 0);
  scene.add(craneRail);

  const movingGroup = new THREE.Group();
  const movingW = pctToWidth(topFloor.width);
  const movingMat = new THREE.MeshStandardMaterial({
    color: '#f5b73b',
    roughness: 0.28,
    metalness: 0.25,
    emissive: '#f5b73b',
    emissiveIntensity: 0.18,
  });
  const movingBlock = new THREE.Mesh(
    new THREE.BoxGeometry(movingW, FLOOR_H * 0.92, FLOOR_DEPTH),
    movingMat,
  );
  movingBlock.castShadow = true;
  movingGroup.add(movingBlock);

  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8 }),
  );
  cable.position.set(0, 0.56, 0);
  movingGroup.add(cable);

  movingGroup.position.set(pctToCenterX(10, topFloor.width), activeY, 0);
  scene.add(movingGroup);

  const fallingSlices: FallingSlice[] = [];
  let shockwave: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number } | null = null;
  let dropped = false;
  let camGoalY = targetCamY;

  setCursor('pointer');
  setOnPointerClick(() => {
    if (!dropped) onClickStage();
  });

  setOnFrame((dt, elapsed) => {
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, camGoalY, dt * 4.5);
    camera.lookAt(0, camGoalY - 1.85, 0);

    // Subtle wind sway on cable when active
    if (!dropped) {
      const sway = Math.sin(elapsed * 3.2) * Math.min(0.06, topFloor.floor * 0.007);
      movingGroup.rotation.z = sway;
    }

    if (shockwave) {
      shockwave.life -= dt;
      if (shockwave.life <= 0) {
        scene.remove(shockwave.mesh);
        shockwave.mat.dispose();
        shockwave = null;
      } else {
        const s = 1 + (0.6 - shockwave.life) * 4.2;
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
        f.vel.y -= 11 * dt;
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
        // Whole block tumbles off
        const missMesh = new THREE.Mesh(
          new THREE.BoxGeometry(pctToWidth(movingWidth), FLOOR_H * 0.92, FLOOR_DEPTH),
          movingMat.clone(),
        );
        missMesh.position.set(pctToCenterX(movingX, movingWidth), topY + FLOOR_H, 0);
        scene.add(missMesh);
        fallingSlices.push({
          mesh: missMesh,
          vel: new THREE.Vector3(movingX > topFloor.x ? 1.4 : -1.4, -0.5, 0.3),
          rotVel: new THREE.Vector3(1.5, 0, movingX > topFloor.x ? -3.2 : 3.2),
          life: 1.3,
        });
        return;
      }

      buildFloorMesh(newFloor);
      camGoalY = newFloor.floor * FLOOR_H + 2.25;

      if (perfect) {
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#f5b73b',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.85, 32), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pctToCenterX(newFloor.x, newFloor.width), newFloor.floor * FLOOR_H, 0);
        scene.add(ring);
        shockwave = { mesh: ring, mat: ringMat, life: 0.6 };
      } else {
        // Compute overhanging trimmed slice to fall in 3D
        const rightDiff = movingX + movingWidth - (topFloor.x + topFloor.width);
        const leftDiff = topFloor.x - movingX;
        const cutPct = Math.max(rightDiff, leftDiff);
        if (cutPct > 1.5) {
          const isRight = rightDiff >= leftDiff;
          const sliceX = isRight ? topFloor.x + topFloor.width : movingX;
          const sliceMesh = new THREE.Mesh(
            new THREE.BoxGeometry(pctToWidth(cutPct), FLOOR_H * 0.9, FLOOR_DEPTH),
            new THREE.MeshStandardMaterial({ color: newFloor.hue, roughness: 0.4 }),
          );
          sliceMesh.position.set(pctToCenterX(sliceX, cutPct), newFloor.floor * FLOOR_H, 0);
          scene.add(sliceMesh);
          fallingSlices.push({
            mesh: sliceMesh,
            vel: new THREE.Vector3(isRight ? 1.35 : -1.35, 0.4, 0.25),
            rotVel: new THREE.Vector3(0.8, 0, isRight ? -3.6 : 3.6),
            life: 1.2,
          });
        }
      }
    },
  };
}
