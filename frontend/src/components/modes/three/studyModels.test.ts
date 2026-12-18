import { RenderScale } from './renderScale';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Pendulum } from './pendulum';
import { onMobius } from './MobiusScene';

test('a point off the centre of the Möbius band changes lanes after one turn and closes after two', () => {
  for (const u of [0, 0.15, Math.PI, 5.34]) {
    const start = onMobius(new Vector3(), u, 0.54);
    const other = onMobius(new Vector3(), u, -0.54);
    const once = onMobius(new Vector3(), u + Math.PI * 2, 0.54);
    const twice = onMobius(new Vector3(), u + Math.PI * 4, 0.54);
    assert.ok(start.distanceTo(once) > 1);
    assert.ok(other.distanceTo(once) < 1e-10);
    assert.ok(start.distanceTo(twice) < 1e-10);
  }
});

test('holding an end ball suspends motion until release, then the other end rises', () => {
  const model = new Pendulum();
  model.lift(-4);
  model.advance(2);
  assert.equal(model.angle, -1.14);
  assert.equal(model.velocity, 0);
  model.held = false;
  model.advance(0);
  assert.equal(model.angle, -1.14);
  model.advance(0.73);
  assert.ok(model.angle > 1.08);
});

test('ideal cradle conserves energy over repeated transfers at variable frame rates', () => {
  const model = new Pendulum();
  const energy = () => 0.5 * model.velocity ** 2 + 21 * (1 - Math.cos(model.angle));
  const initial = energy();
  for (let i = 0; i < 5000; i++) {
    model.advance([1 / 24, 1 / 60, 1 / 144][i % 3]);
    assert.ok(Math.abs(energy() / initial - 1) < 0.02);
  }
});

test('resolution backs off under sustained load and recovers slowly without altering the HUD', () => {
  const scale = new RenderScale();
  assert.equal(scale.pixelRatio(1920, 1080, 1), 1);
  assert.equal(scale.pixelRatio(390, 844, 3), 2);
  const high = scale.pixelRatio(3840, 2160, 2);
  assert.ok(high * high * 3840 * 2160 <= 3_200_001);
  assert.equal(scale.sample(2000), false);
  assert.equal(scale.pixelRatio(1920, 1080, 1), 1);
  for (let n = 0; n < 200; n++) scale.sample(50);
  const low = scale.pixelRatio(1920, 1080, 1);
  assert.ok(low < 1 && low >= 0.66);
  for (let n = 0; n < 120; n++) scale.sample(16.667);
  assert.equal(scale.pixelRatio(1920, 1080, 1), low);
  for (let n = 0; n < 2100; n++) scale.sample(16.667);
  assert.equal(scale.pixelRatio(1920, 1080, 1), 1);
});
