import { MathUtils } from 'three';
import type { ThreeStageContext } from './ThreeStage';

/** Drag rotates the object in world space, independent of its automatic motion. */
export function modelOrbit(stage: ThreeStageContext, initialYaw: number, min = -0.9, max = 0.9) {
  const { canvas } = stage;
  let drag: PointerEvent | null = null;
  const orbit = {
    yaw: initialYaw,
    tilt: 0,
    get dragging() {
      return drag !== null;
    },
  };
  const start = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  const move = (e: PointerEvent) => {
    if (drag?.pointerId !== e.pointerId) return;
    orbit.yaw += (e.clientX - drag.clientX) * 0.012;
    orbit.tilt = MathUtils.clamp(orbit.tilt + (e.clientY - drag.clientY) * 0.009, min, max);
    drag = e;
    stage.invalidate();
  };
  const release = (e: PointerEvent) => {
    if (e.pointerId === drag?.pointerId) drag = null;
  };
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('lostpointercapture', release);
  stage.onDispose(() => {
    canvas.removeEventListener('pointerdown', start);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('lostpointercapture', release);
  });
  return orbit;
}
