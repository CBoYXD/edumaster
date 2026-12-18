import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ThreeStageContext } from './ThreeStage';

const digits = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const tipLengths = [0.102, 0.074, 0.092, 0.086, 0.06];

// Skin colour, nails and short-range ambient occlusion are baked into the skinned mesh.
function complexion(mesh: THREE.SkinnedMesh) {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.59,
    metalness: 0,
    envMapIntensity: 0.57,
    sheen: 0.12,
    sheenColor: '#f6a68e',
    sheenRoughness: 0.85,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 bindPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbindPoint=position;',
      );
    shader.fragmentShader =
      'varying vec3 bindPoint;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 coord=fract(bindPoint*vec3(373.6,401.08,317.531));
      coord+=dot(coord,coord.yzx+33.33);
      float pores=fract((coord.x+coord.y)*coord.z);
      diffuseColor.rgb *= .945+.11*pores;
    `,
      );
  };
  mesh.material = material;
}

function pose(arm: THREE.Object3D, side: 1 | -1, stage: ThreeStageContext) {
  const { scene } = stage;
  const holder = new THREE.Group();
  const root = new THREE.Group();
  const wrist = arm.getObjectByName('hand')!;
  const mesh = arm.getObjectByName('hand_mesh') as THREE.SkinnedMesh;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const finger = digits.map((name) =>
    [1, 2, 3].map((i) => {
      const joint = arm.getObjectByName(name + '_0' + i)!;
      return { joint, rest: joint.quaternion.clone() };
    }),
  );
  // Mirror just once, in model space. Each wrist owns an independent skeleton.
  arm.position.copy(wrist.getWorldPosition(new THREE.Vector3())).negate();
  holder.rotation.x = -Math.PI / 2;
  holder.scale.set(side * 1.22, 1.22, -1.22);
  holder.add(arm);
  root.add(holder);
  scene.add(root);
  stage.onDispose(() => mesh.skeleton.dispose());

  const wristHome = new THREE.Vector3(0.686 * side, 0.32, 0.676 + (side > 0 ? 0.03 : 0));
  root.position.copy(wristHome);
  root.rotation.y = side * 0.099;
  const contact = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const start = new THREE.Vector3();
  const curl = [
    [-0.09, 0.1, 0.07],
    [0.07, 0.12, 0.2],
    [0.03, 0.13, 0.19],
    [0.04, 0.04, 0.13],
    [0.055, 0.085, 0.17],
  ];
  let elapsedPress = 1;
  let selected = 1;
  return {
    press(target: THREE.Vector3, index: number) {
      selected = index;
      start.copy(root.position);
      contact.copy(target);
      elapsedPress = 0;
    },
    update(dt: number, t: number) {
      const clock = stage.reducedMotion ? 0 : t;
      elapsedPress += dt;
      const incoming = THREE.MathUtils.smoothstep(elapsedPress, 0, 0.105);
      const lifting = THREE.MathUtils.smoothstep(elapsedPress, 0.125, 0.355);
      const weight = incoming * (1 - lifting);
      for (let i = 0; i < finger.length; i++) {
        const push = i === selected ? weight : -0.18 * weight;
        const idle = Math.sin(clock * 1.57 + i * 0.9 + side) * 0.019;
        finger[i].forEach(({ joint, rest }, j) => {
          joint.quaternion.copy(rest);
          joint.rotateX(curl[i][j] + (j === 0 ? 0.22 : 0.12) * push + idle);
        });
      }
      goal.copy(wristHome);
      goal.x += 0.009 * Math.sin(clock * 1.25 + side);
      goal.y += 0.006 * Math.sin(clock * 1.65 + side);
      if (lifting < 1) {
        // Track the distal joint after curl, not the palm centre.
        offset.set(0, tipLengths[selected], 0.023);
        finger[selected][2].joint.localToWorld(offset).sub(root.position);
        offset.multiplyScalar(-1).add(contact);
        offset.y = Math.max(0.25, offset.y);
        offset.y += Math.sin(incoming * Math.PI) * 0.065;
        offset.lerpVectors(start, offset, incoming);
        goal.lerp(offset, 1 - lifting);
      }
      root.position.copy(goal);
    },
  };
}

export function mountTypingHands(stage: ThreeStageContext) {
  let cancelled = false;
  let hands: Record<'left' | 'right', ReturnType<typeof pose>> | undefined;
  stage.onDispose(() => {
    cancelled = true;
  });
  new GLTFLoader().load(
    '/models/hand.glb',
    (gltf) => {
      if (cancelled) return;
      const arm = gltf.scene;
      arm.updateMatrixWorld(true);
      complexion(arm.getObjectByName('hand_mesh') as THREE.SkinnedMesh);
      const other = clone(arm);
      hands = { left: pose(arm, -1, stage), right: pose(other, 1, stage) };
      stage.invalidate();
    },
    undefined,
    () => {
      /* The keyboard remains playable if the model can't be fetched. */
    },
  );
  return {
    press(side: 'left' | 'right', target: THREE.Vector3, index: number) {
      hands?.[side].press(target, index);
    },
    update(dt: number, t: number) {
      hands?.left.update(dt, t);
      hands?.right.update(dt, t);
    },
  };
}
