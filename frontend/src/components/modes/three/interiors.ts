import { embers, firelight, skylight } from './forge';
import * as THREE from 'three';
import { createRng } from '../../../engine/prng';
import { contactShadow, createRoundedBoxGeometry, surfaceMaps } from './pbrUtils';
import { softLight } from './atmosphere';

// Share a draw call for repeated architectural details. Colour is per instance.
class Batch {
  private instances: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
  constructor(
    private geometry: THREE.BufferGeometry,
    private material: THREE.Material,
  ) {}
  add(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(w, h, d),
    );
    this.instances.push({ matrix, color: new THREE.Color(color) });
  }
  mount(parent: THREE.Object3D) {
    const group = new THREE.InstancedMesh(this.geometry, this.material, this.instances.length);
    this.instances.forEach(({ matrix, color }, i) => {
      group.setMatrixAt(i, matrix);
      group.setColorAt(i, color);
    });
    group.receiveShadow = true;
    parent.add(group);
    return group;
  }
}
const metal = () => new THREE.MeshStandardMaterial({ metalness: 0.65, roughness: 0.39 });
const blocks = () => new Batch(createRoundedBoxGeometry(1, 1, 1, 0.04, 1), metal());

export function vault(scene: THREE.Scene) {
  const rng = createRng(419);
  scene.fog = new THREE.FogExp2('#061b22', 0.052);
  scene.background = new THREE.Color('#03131c');
  scene.environmentIntensity = 0.22;
  const rockMaps = surfaceMaps('rock_surface');
  const metalMaps = surfaceMaps('metal_plate_02');
  const bronze = new THREE.MeshStandardMaterial({
    ...metalMaps,
    metalness: 0.71,
    roughness: 0.57,
    normalScale: new THREE.Vector2(2, 2),
  });
  const masonry = new Batch(
    createRoundedBoxGeometry(1, 1, 1, 0.025, 1),
    new THREE.MeshStandardMaterial({
      ...rockMaps,
      roughness: 0.48,
      metalness: 0.14,
      normalScale: new THREE.Vector2(0.85, 0.85),
    }),
  );
  const brass = blocks();
  const floorColors = ['#506576', '#546978', '#4a616b', '#58778d', '#48627c'];
  for (let i = -9; i <= 9; i++)
    for (let j = -8; j <= 3; j++) {
      masonry.add(
        rng.pick(floorColors),
        i * 1.18 + (j % 2) * 0.59,
        -0.98,
        j * 0.85,
        1.174,
        0.2,
        0.84,
      );
    }
  for (let i = -8; i <= 8; i++)
    for (let j = 0; j < 11; j++) {
      masonry.add(
        rng.pick(['#344657', '#3f4f56', '#344b53', '#354655']),
        i * 1.27 + (j % 2) * 0.64,
        -0.58 + j * 0.62,
        -7.7,
        1.26,
        0.61,
        0.68,
      );
    }
  const columns = new Batch(new THREE.CylinderGeometry(1, 1, 1, 24), bronze);
  const rings = new Batch(new THREE.CylinderGeometry(1, 1, 1, 32), metal());
  const pile = new Batch(
    new THREE.CylinderGeometry(1, 1, 1, 20),
    new THREE.MeshStandardMaterial({ metalness: 0.87, roughness: 0.21, envMapIntensity: 1.05 }),
  );
  const fire = firelight(scene);
  const sparks = embers(scene);
  const shafts = skylight(scene);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = (3.42 + k * 2.3) * side,
        z = -1.6 - k * 0.87;
      const stone = '#507080';
      columns.add(stone, x, 1.66, z, 0.49, 5.4, 0.49);
      for (const h of [-0.75, -0.52, -0.29, 3.43, 3.66]) {
        columns.add(stone, x, h, z, 0.7, 0.2, 0.7);
        rings.add('#bc8431', x, h + 0.1, z, 0.705, 0.046, 0.705);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        brass.add(
          '#98723d',
          x + 0.49 * Math.sin(a),
          1.58,
          z + 0.49 * Math.cos(a),
          0.026,
          3.6,
          0.03,
          0,
          a,
        );
      }
      for (let i = 0; i < 335; i++) {
        const r = rng.next() * 1.68,
          a = rng.next() * Math.PI * 2;
        pile.add(
          rng.pick(['#c99138', '#f2c05d', '#ad7d2c']),
          x + r * Math.cos(a),
          -0.85 + Math.pow(1 - r / 1.68, 2) * 0.47,
          z + 1.12 + r * Math.sin(a),
          0.105,
          0.024,
          0.105,
          (rng.next() - 0.5) * 0.45,
          a,
          (rng.next() - 0.5) * 0.45,
        );
      }
    }
    const x = side * 2.58;
    const fireReflection = softLight('#fb6122', 3.2, 0.47);
    fireReflection.scale.x = 1.22;
    fireReflection.position.set(x, -0.86, -0.48);
    scene.add(fireReflection);
    contactShadow(scene, x, -0.873, -0.48, 2.45, 2.85, true, 0.5);
    contactShadow(scene, x, -0.875, -0.7, 0.94, 0.94, true);
    for (const [y, r, h] of [
      [-0.8, 0.41, 0.16],
      [-0.694, 0.31, 0.062],
      [-0.605, 0.225, 0.12],
      [-0.21, 0.148, 0.76],
      [0.185, 0.212, 0.063],
      [0.29, 0.265, 0.148],
      [0.44, 0.375, 0.16],
      [0.616, 0.56, 0.052],
    ]) {
      columns.add('#896032', x, y, -0.7, r, h, r);
      rings.add('#e4993b', x, y + h / 2, -0.7, r + 0.006, 0.022, r + 0.006);
    }
    const patina = bronze.clone();
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.29, 0.31, 32), patina);
    bowl.material.color.set('#c99971');
    bowl.position.set(x, 0.47, -0.7);
    scene.add(bowl);
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      brass.add(
        '#be8136',
        x + 0.418 * Math.sin(a),
        0.47,
        -0.7 + 0.418 * Math.cos(a),
        0.023,
        0.424,
        0.035,
        0,
        a,
        0.719,
      );
    }
  }
  const door = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.3, 96), bronze.clone());
  door.position.set(0, 1.69, -7.17);
  door.material.color.set('#77b6c9');
  door.rotation.x = Math.PI / 2;
  scene.add(door);
  // The dial turns around an engraved celestial compass.
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(2.48, 96), bronze.clone());
  dialFace.position.set(0, 1.69, -6.968);
  dialFace.material.color.set('#3a6574');
  scene.add(dialFace);
  const wheel = new THREE.Group();
  wheel.position.set(0, 1.69, -6.94);
  scene.add(wheel);
  const glint = new THREE.MeshBasicMaterial({ color: '#5cdedc', toneMapped: false });
  const gilt = new THREE.MeshStandardMaterial({
    color: '#e89735',
    metalness: 0.79,
    roughness: 0.31,
  });
  for (const r of [0.27, 0.38, 0.54, 1.28, 1.35, 1.94, 2.32, 2.45, 2.84, 3.23, 3.35]) {
    const edge = r === 2.32 || r === 1.28 || r === 0.38;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, edge ? 0.015 : r === 1.94 ? 0.019 : 0.05, 8, 112),
      edge ? glint : gilt,
    );
    ring.position.z = 0.048;
    wheel.add(ring);
  }
  const gem = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.29),
    new THREE.MeshStandardMaterial({
      color: '#08d3ec',
      emissive: '#008c9c',
      roughness: 0.1,
      flatShading: true,
      metalness: 0.38,
    }),
  );
  gem.position.z = 0.15;
  wheel.add(gem);
  const glyphs = blocks();
  const rays = new Batch(new THREE.OctahedronGeometry(1), gilt);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const r = i % 3 ? 0.88 : 1.31;
    rays.add(
      '#fff5cd',
      r * Math.cos(a),
      r * Math.sin(a),
      0.13,
      i % 3 ? 0.36 : 0.94,
      i % 3 ? 0.064 : 0.2,
      i % 3 ? 0.08 : 0.21,
      a,
    );
    rays.add('#ffdcab', 3.035 * Math.cos(a), 3.035 * Math.sin(a), 0.05, 0.15, 0.24, 0.128, a);
    const b = a + Math.PI / 24;
    const c = b + Math.PI / 24;
    glyphs.add(
      '#93aa89',
      3.023 * Math.cos(b),
      3.023 * Math.sin(b),
      0.058,
      0.35,
      0.042,
      0.074,
      b + Math.PI / 4,
    );
    glyphs.add(
      '#93aa89',
      3.023 * Math.cos(c),
      3.023 * Math.sin(c),
      0.058,
      0.35,
      0.042,
      0.074,
      c - Math.PI / 4,
    );
  }
  rays.mount(wheel);
  for (let i = 0; i < 96; i++) {
    const a = (i * Math.PI) / 48;
    glyphs.add(
      '#d5b04e',
      2.66 * Math.cos(a),
      2.66 * Math.sin(a),
      0.016,
      i % 4 ? 0.11 : 0.25,
      0.051,
      0.08,
      a,
    );
    if (i % 4 === 0) {
      glyphs.add('#e9aa57', 2.16 * Math.cos(a), 2.16 * Math.sin(a), 0.1, 0.194, 0.036, 0.08, a);
      glyphs.add('#987441', 1.65 * Math.cos(a), 1.65 * Math.sin(a), 0.021, 0.42, 0.041, 0.076, a);
    }
  }
  glyphs.mount(wheel);
  pile.mount(scene);
  masonry.mount(scene);
  columns.mount(scene);
  rings.mount(scene);
  brass.mount(scene);
  const core = softLight('#25ebef', 3.8, 0.65);
  core.position.set(0, 1.69, -6.55);
  scene.add(core);
  const moon = new THREE.SpotLight('#73ccff', 76, 16, Math.PI / 6, 0.68);
  moon.position.set(2.1, 5.91, -3.2);
  moon.target.position.set(-0.78, -0.8, -2.08);
  scene.add(moon, moon.target);
  const fill = new THREE.PointLight('#2edbf9', 35, 9);
  fill.position.set(-0.56, 2.82, -4.43);
  scene.add(fill);
  return (time: number) => {
    wheel.rotation.z = time * 0.055;
    gem.rotation.set(time * 0.51, time * 0.44, 0);
    fire(time);
    sparks(time);
    shafts(time);
  };
}
