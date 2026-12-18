import * as THREE from 'three';
import type { ThreeStageContext } from './ThreeStage';
import { createRoundedBoxGeometry } from './pbrUtils';
import { digitSprite, padColor, padColors, type DuelPad } from './duelPad';
import { dustField, softLight } from './atmosphere';

export const solids = [
  { name: 'Куб', formula: 'V=a^3', geometry: () => createRoundedBoxGeometry(2, 2, 2, 0.06, 3) },
  {
    name: 'Конус',
    formula: 'V=\\frac{1}{3}\\pi r^2 h',
    geometry: () => new THREE.ConeGeometry(1.2, 2.4, 64),
  },
  {
    name: 'Куля',
    formula: 'V=\\frac{4}{3}\\pi r^3',
    geometry: () => new THREE.SphereGeometry(1.3, 64, 48),
  },
  {
    name: 'Циліндр',
    formula: 'V=\\pi r^2 h',
    geometry: () => new THREE.CylinderGeometry(1.15, 1.15, 2.3, 64),
  },
];

export function opticalGlass(color: string) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.115,
    metalness: 0.04,
    transmission: 0.8,
    thickness: 0.78,
    attenuationColor: color,
    attenuationDistance: 2.25,
    ior: 1.34,
    clearcoat: 0.76,
    clearcoatRoughness: 0.17,
    envMapIntensity: 1.42,
  });
}

export function lab(stage: ThreeStageContext) {
  const { scene, camera } = stage;
  stage.renderer.transmissionResolutionScale = 0.67;
  camera.position.set(0, 2.5, 5.4);
  camera.lookAt(0, -0.41, 0);
  scene.background = new THREE.Color('#030915');
  scene.environmentIntensity = 0.39;
  scene.fog = new THREE.Fog('#030915', 5.8, 14);
  const grid = new THREE.GridHelper(26, 52, 0x286ba1, 0x152b45);
  grid.position.y = -1.75;
  scene.add(grid);
  const glow = softLight('#145dad', 8, 0.71);
  glow.position.set(0, 0.25, -1.92);
  const key = new THREE.DirectionalLight('#cefaff', 2.2);
  key.position.set(-2, 3, 1);
  const rim = new THREE.DirectionalLight('#4586ff', 3.5);
  rim.position.set(2.5, 1, -2);
  const lamp = new THREE.PointLight('#18c8ff', 4, 4.6);
  lamp.position.set(0, -0.87, 0.65);
  scene.add(key, rim, lamp, glow);
  return dustField(scene, 'lab');
}

export function podium(color: string) {
  const root = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({
    color: '#35475f',
    roughness: 0.26,
    metalness: 0.94,
  });
  const plate = new THREE.MeshStandardMaterial({
    color: '#0a172b',
    roughness: 0.31,
    metalness: 0.53,
  });
  const emission = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  for (const [r, y, h, mat] of [
    [1.85, -0.155, 0.17, frame],
    [1.81, -0.054, 0.027, emission],
    [1.84, -0.024, 0.035, frame],
    [1.76, 0, 0.038, plate],
  ] as const) {
    const layer = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 128), mat);
    layer.position.y = y;
    root.add(layer);
  }
  for (const r of [0.37, 0.51, 1.34, 1.68, 1.752]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 128), emission);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.023;
    root.add(ring);
  }
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(), emission, 144);
  const tmp = new THREE.Object3D();
  for (let i = 0; i < ticks.count; i++) {
    const a = (i * Math.PI) / 72;
    const len = i % 12 === 0 ? 0.224 : i % 3 === 0 ? 0.126 : 0.042;
    tmp.position.set((1.62 - len / 2) * Math.cos(a), 0.024, (1.62 - len / 2) * Math.sin(a));
    tmp.rotation.y = -a;
    tmp.scale.set(len, 0.006, i % 12 ? 0.011 : 0.023);
    tmp.updateMatrix();
    ticks.setMatrixAt(i, tmp.matrix);
  }
  root.add(ticks);
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(1.33, 0.49, 1.38, 80, 1, true),
    new THREE.ShaderMaterial({
      uniforms: { glint: { value: emission.color } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec2 st;
      uniform vec3 glint;
      void main(){
        float glow=.22*pow(1.-st.y,3.);
        gl_FragColor=vec4(glint,glow*(.8+.2*cos(st.x*251.328)));
      }
    `,
    }),
  );
  cone.position.y = 0.735;
  const flare = softLight(color, 2.38, 0.57);
  flare.position.y = 0.152;
  root.add(flare, cone);
  return { root, emission, flare };
}

export function duelSolids(stage: ThreeStageContext, getPad: () => DuelPad) {
  const { scene, camera } = stage;
  const dust = lab(stage);
  const target = new THREE.SphereGeometry(1.65, 12, 8);
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  const choices = solids.map(({ geometry }, i) => {
    const model = new THREE.Mesh(geometry(), opticalGlass(padColors[i]));
    const display = podium(padColors[i]);
    const digit = digitSprite(i, 1.08);
    const group = new THREE.Group();
    const hit = new THREE.Mesh(target, invisible);
    hit.userData.slot = i;
    digit.userData.slot = i;
    digit.position.set(0, -1.03, 1.59);
    digit.renderOrder = 3;
    display.root.position.y = -1.67;
    group.add(model, hit, digit, display.root);
    scene.add(group);
    return { group, hit, model, display, digit };
  });
  const targets = choices.flatMap((c) => [c.hit, c.digit]);
  const locate = (ray: THREE.Raycaster) =>
    ray.intersectObjects(targets, false)[0]?.object.userData.slot ?? -1;
  let hover = -1;
  stage.setOnPointerMove(({ raycaster }) => {
    hover = locate(raycaster);
    stage.setCursor(hover !== -1 && !getPad().choices[hover]?.disabled ? 'pointer' : 'default');
  });
  stage.setOnPointerClick(({ raycaster }) => {
    const slot = locate(raycaster);
    if (slot !== -1) getPad().pick(slot);
  });
  stage.setOnFrame((dt, elapsed) => {
    const pad = getPad();
    const time = stage.reducedMotion ? 0 : elapsed;
    dust(time);
    const compact = camera.aspect < 1.16;
    const step = Math.min(1.88, camera.aspect * (compact ? 1.98 : 1.03));
    choices.forEach(({ group, model, display, digit }, i) => {
      const color = padColor(pad, i);
      const active = pad.picked === i || hover === i || pad.hovered === i;
      group.position.set(
        step * (compact ? (i % 2) - 0.5 : i - 1.5),
        compact ? (i < 2 ? 0.83 : -0.28) : 0.16,
        0,
      );
      group.scale.setScalar(Math.min(compact ? 0.244 : 0.46, step * 0.241));
      model.material.color.set(color);
      model.material.attenuationColor.set(color);
      display.emission.color.set(color);
      display.flare.material.color.set(color);
      digit.material.color.set(color);
      model.position.y = 0.09 * Math.sin(time * 1.55 + i);
      model.rotation.y = 0.4 + time * 0.35;
      model.scale.setScalar(THREE.MathUtils.damp(model.scale.x, active ? 1.14 : 1, 13, dt));
    });
  });
}
