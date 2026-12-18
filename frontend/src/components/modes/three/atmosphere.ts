import * as THREE from 'three';
import { createRng } from '../../../engine/prng';
import type { ThreeStageContext } from './ThreeStage';

export function softLight(color: string, size: number, strength = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [i, a] of [1, 0.54, 0.23, 0.08, 0.02, 0].entries())
    glow.addColorStop(i / 5, `rgba(255,255,255,${a})`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      color,
      opacity: strength,
      transparent: true,
      depthWrite: false,
      map: new THREE.CanvasTexture(canvas),
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

// Keep the focal plane stable for picking. Only the eye position drifts.
export function cameraRig(
  { canvas, camera }: ThreeStageContext,
  target: THREE.Vector3,
  width: number,
  distance: number,
  hasSidePanel = false,
) {
  const origin = camera.position.clone();
  const cursor = new THREE.Vector2();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-height:540px) and (orientation:landscape)');
  const look = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const rect = canvas.getBoundingClientRect();
    cursor.set(
      (event.clientX - rect.left) / rect.width - 0.5,
      (event.clientY - rect.top) / rect.height - 0.5,
    );
  };
  const reset = () => cursor.set(0, 0);
  canvas.addEventListener('pointermove', look);
  canvas.addEventListener('pointerleave', reset);

  const startFov = camera.fov;
  return {
    frame(dt: number, elapsed: number) {
      const shift = hasSidePanel && compact.matches;
      const usableAspect = camera.aspect * (shift ? 0.57 : 1);
      const fov = Math.max(
        startFov,
        THREE.MathUtils.radToDeg(2 * Math.atan(width / (2 * usableAspect * distance))),
      );
      if (fov !== camera.fov) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      // Shift the frustum with the control panel so raycasting follows the exact same transform.
      if (shift && (!camera.view?.enabled || camera.view.fullWidth !== camera.aspect)) {
        camera.setViewOffset(camera.aspect, 1, camera.aspect * 0.216, 0, camera.aspect, 1);
      } else if (!shift && camera.view?.enabled) camera.clearViewOffset();
      const k = 1 - Math.exp(-4 * dt);
      const intro = motion.matches ? 0 : Math.exp(-elapsed * 3);
      const drift = motion.matches ? 0 : cursor.x;
      camera.position.x += (origin.x + drift * 0.33 + intro * 0.47 - camera.position.x) * k;
      camera.position.y +=
        (origin.y + (motion.matches ? 0 : cursor.y) * 0.15 + intro * 0.25 - camera.position.y) * k;
      camera.position.z = origin.z + intro * 0.55;
      camera.lookAt(target);
    },
    dispose() {
      canvas.removeEventListener('pointermove', look);
      canvas.removeEventListener('pointerleave', reset);
    },
  };
}

export function dustField(scene: THREE.Scene, room: 'vault' | 'lab') {
  const rng = createRng(164);
  const coords = [];
  for (let i = 0; i < 250; i++)
    coords.push((rng.next() - 0.5) * 10, rng.next() * 5 - 1, -rng.next() * 4);
  const particles = new THREE.BufferGeometry();
  particles.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  const dust = new THREE.Points(
    particles,
    new THREE.PointsMaterial({
      color: room === 'vault' ? 0xffbb52 : 0x86ffe4,
      size: 0.019,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(dust);
  return (elapsed: number) => {
    dust.position.y = Math.sin(elapsed * 0.47) * 0.4;
    dust.rotation.y = Math.sin(elapsed * 0.21) * 0.12;
  };
}

// Printed enamel drafting surface, laid over the physical desk.
export function draftingMat(scene: THREE.Scene, accent: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1720';
  ctx.fillRect(0, 0, 2048, 1024);
  ctx.strokeStyle = accent;
  for (let i = 0; i < 64; i++) {
    ctx.globalAlpha = i % 4 === 0 ? 0.36 : 0.13;
    ctx.beginPath();
    ctx.moveTo(i * 32, 0);
    ctx.lineTo(i * 32, 1024);
    ctx.moveTo(0, i * 32);
    ctx.lineTo(2048, i * 32);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 2004, 980);
  ctx.fillStyle = accent;
  ctx.font = '16px monospace';
  for (let i = 0; i < 120; i++) {
    for (const x of [33, 2015])
      ctx.fillRect(x, 32 + i * 8, (x === 33 ? 1 : -1) * (i % 5 ? 10 : 24), 2);
    if (i % 10 === 0) ctx.fillText(String(i).padStart(3, '0'), 65, 39 + i * 8);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.Mesh(
    new THREE.PlaneGeometry(4.9, 2.45),
    new THREE.MeshStandardMaterial({ map, roughness: 0.7 }),
  );
  mat.rotation.x = -Math.PI / 2;
  mat.position.y = -0.012;
  mat.receiveShadow = true;
  scene.add(mat);
}
