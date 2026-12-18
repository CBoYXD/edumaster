import * as THREE from 'three';
import { createRoundedBoxGeometry } from './pbrUtils';
import { Pendulum } from './pendulum';
import type { ThreeStageContext } from './ThreeStage';

const radius = 0.355;
const length = 1.87;
const pivot = 2.53;

export function mountCradle(stage: ThreeStageContext) {
  const { scene, camera, canvas } = stage;
  camera.fov = 17.7;
  camera.position.set(3.95, 4.45, 11.2);
  camera.lookAt(0, 1.09, 0);
  camera.updateProjectionMatrix();
  scene.environmentIntensity = 0.64;
  stage.renderer.toneMappingExposure = 0.84;
  const key = new THREE.DirectionalLight('#f8fbff', 2.8);
  key.position.set(-3, 7, 2);
  const rim = new THREE.DirectionalLight('#ffbd54', 3.4);
  rim.position.set(4, 2, -4);
  scene.add(key, rim);
  const root = new THREE.Group();
  scene.add(root);
  const gold = new THREE.MeshStandardMaterial({ color: '#f69c20', roughness: 0.14, metalness: 1 });
  const chrome = new THREE.MeshStandardMaterial({
    color: '#c1cee5',
    roughness: 0.105,
    metalness: 1,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: '#191d26',
    roughness: 0.39,
    metalness: 0.72,
  });
  const black = new THREE.MeshStandardMaterial({
    color: '#0b0c11',
    roughness: 0.46,
    metalness: 0.28,
  });
  const cord = new THREE.MeshBasicMaterial({ color: '#aaaeb6' });
  const base = new THREE.Mesh(createRoundedBoxGeometry(4.9, 0.23, 1.9, 0.09, 3), dark);
  const foot = new THREE.Mesh(createRoundedBoxGeometry(4.77, 0.14, 1.8, 0.04, 2), black);
  foot.position.y = -0.13;
  root.add(base, foot);
  const trim = new THREE.Mesh(createRoundedBoxGeometry(4.81, 0.024, 1.84, 0.01, 2), gold);
  trim.position.y = -0.087;
  root.add(trim);
  const dial = new THREE.Group();
  const ruler = new THREE.InstancedMesh(new THREE.BoxGeometry(0.009, 0.008, 1), chrome, 81);
  for (let i = 0; i <= 80; i++) {
    const mark = new THREE.Matrix4().makeScale(1, 1, i % 5 ? 0.064 : 0.125);
    mark.setPosition((i - 40) * 0.048, 0.117, 0.82);
    ruler.setMatrixAt(i, mark);
  }
  dial.add(ruler);
  root.add(dial);
  for (const z of [-0.62, 0.62]) {
    const rail = new THREE.CurvePath<THREE.Vector3>();
    const pt = (x: number, y: number) => new THREE.Vector3(x, y, z);
    rail.add(new THREE.LineCurve3(pt(-2.12, 0.12), pt(-2.12, 2.28)));
    rail.add(new THREE.QuadraticBezierCurve3(pt(-2.12, 2.28), pt(-2.12, pivot), pt(-1.87, pivot)));
    rail.add(new THREE.LineCurve3(pt(-1.87, pivot), pt(1.87, pivot)));
    rail.add(new THREE.QuadraticBezierCurve3(pt(1.87, pivot), pt(2.12, pivot), pt(2.12, 2.28)));
    rail.add(new THREE.LineCurve3(pt(2.12, 2.28), pt(2.12, 0.12)));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 144, 0.052, 12), chrome));
    for (const x of [-2.12, 2.12]) {
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.114, 0.15, 20), gold);
      joint.position.set(x, 0.19, z);
      root.add(joint);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.081, 0.081, 0.033, 20), black);
      collar.position.set(x, 0.25, z);
      root.add(collar);
    }
  }
  const geometry = new THREE.SphereGeometry(radius, 48, 28);
  const stringGeometry = new THREE.CylinderGeometry(0.008, 0.008, Math.hypot(length, 0.62), 6);
  const pinGeometry = new THREE.CylinderGeometry(0.072, 0.072, 0.07, 16);
  const shadowMap = document.createElement('canvas');
  shadowMap.width = shadowMap.height = 64;
  const ctx = shadowMap.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, '#000c');
  grad.addColorStop(1, '#0000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(shadowMap);
  const items = Array.from({ length: 5 }, (_, i) => {
    const x = (i - 2) * 2 * radius;
    const hinge = new THREE.Group();
    hinge.position.set(x, pivot, 0);
    root.add(hinge);
    const ball = new THREE.Mesh(geometry, i === 0 || i === 4 ? gold : chrome);
    ball.position.y = -length;
    hinge.add(ball);
    for (const sign of [-1, 1]) {
      const pin = new THREE.Mesh(pinGeometry, gold);
      pin.position.set(x, pivot, 0.62 * sign);
      pin.rotation.z = Math.PI / 2;
      const wire = new THREE.Mesh(stringGeometry, cord);
      wire.position.set(0, -length * 0.5, sign * 0.31);
      wire.rotation.x = sign * Math.atan(0.62 / length);
      hinge.add(wire);
      root.add(pin);
    }
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.82),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, 0.119, 0);
    root.add(shadow);
    return { hinge, shadow };
  });
  const path = new THREE.LineDashedMaterial({
    color: '#f5b947',
    dashSize: 0.06,
    gapSize: 0.05,
    transparent: true,
    opacity: 0.8,
  });
  for (const side of [-1, 1]) {
    const curve = Array.from(
      { length: 51 },
      (_, i) =>
        new THREE.Vector3(
          side * (radius * 4 + length * Math.sin(i * 0.024)),
          pivot - length * Math.cos(i * 0.024),
          0,
        ),
    );
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve), path);
    line.computeLineDistances();
    root.add(line);
  }
  const motion = new Pendulum();
  let pointer: number | null = null;
  let side = 1;
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const target = new THREE.Vector3();
  const drag = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const dx = (e.clientX - rect.left) / rect.width - 0.5;
    if (e.type === 'pointerdown') {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      side = dx > 0 ? 1 : -1;
    }
    if (e.pointerId !== pointer) return;
    ray.setFromCamera(
      new THREE.Vector2(dx * 2, 1 - (2 * (e.clientY - rect.top)) / rect.height),
      camera,
    );
    if (!ray.ray.intersectPlane(plane, target)) return;
    const offset = (side * target.x) / root.scale.x - 4 * radius;
    stage.invalidate();
    motion.lift(side * Math.asin(THREE.MathUtils.clamp(offset / length, 0.05, 0.91)));
  };
  const release = () => {
    pointer = null;
    motion.held = false;
  };
  canvas.addEventListener('pointerdown', drag);
  canvas.addEventListener('pointermove', drag);
  canvas.addEventListener('lostpointercapture', release);
  stage.setOnFrame((dt) => {
    motion.advance(dt);
    root.scale.setScalar(Math.min(1, camera.aspect / 1.91));
    root.position.y = 1.09 * (1 - root.scale.x);
    for (const index of [0, 4]) {
      const { hinge, shadow } = items[index];
      const angle = index === 0 ? Math.min(motion.angle, 0) : Math.max(motion.angle, 0);
      hinge.rotation.z = angle;
      shadow.position.x = hinge.position.x + length * Math.sin(angle);
      shadow.material.opacity = Math.max(0, 1 - 2.5 * Math.abs(angle));
    }
  });
  return () => {
    canvas.removeEventListener('pointerdown', drag);
    canvas.removeEventListener('pointermove', drag);
    canvas.removeEventListener('lostpointercapture', release);
  };
}
