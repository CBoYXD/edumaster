// Five equal masses with perfectly elastic, instantaneous transfer through the resting row.
// A negative angle is the left ball, a positive angle the right one.
export class Pendulum {
  angle = -0.9;
  velocity = 0;
  held = false;
  advance(seconds: number) {
    if (this.held || seconds <= 0) return;
    const steps = Math.ceil(seconds * 240);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity -= Math.sin(this.angle) * 21 * dt;
      this.angle += this.velocity * dt;
    }
  }
  lift(angle: number) {
    this.held = true;
    this.velocity = 0;
    this.angle = Math.max(-1.14, Math.min(1.14, angle));
  }
}
