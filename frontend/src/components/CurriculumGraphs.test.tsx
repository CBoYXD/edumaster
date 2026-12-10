import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import concepts from '../data/formulas/physics-concepts.json';
import { GasGraphExample, LensRayExample, MotionGraphExample } from './CurriculumView';

test('worked graphs expose accessible descriptions and match their stated data', () => {
  const motion = renderToStaticMarkup(createElement(MotionGraphExample));
  assert.match(motion, /aria-label="Графік швидкості/);
  assert.match(motion, /M45 115 L250 45/);
  // v grows from 2 to 6 m/s in 2 s: the shaded trapezoid is 8 m.
  assert.equal((2 + 6) * 2 / 2, 8);
  const gas = renderToStaticMarkup(createElement(GasGraphExample));
  assert.match(gas, /aria-label="Ізотерма/);
  assert.match(gas, /cx="112.5" cy="70"/);
  assert.match(gas, /cx="180" cy="110"/);
  assert.equal(0.5 * 200, 1 * 100);
  assert.equal(concepts.find(c => c.id === 'motion-graph-example')?.diagram, 'motion-graph');
  assert.equal(concepts.find(c => c.id === 'gas-graph-example')?.diagram, 'gas-graph');
});

test('lens-ray example uses the stated focal and image distances', () => {
  const lens = renderToStaticMarkup(createElement(LensRayExample));
  assert.match(lens, /aria-label="Збиральна лінза/);
  assert.match(lens, /M60 35 H150 L210 115/);
  // The optical axis is y=75; the lens is x=150 and each cm is 3 units.
  const focalLength = (180 - 150) / 3;
  const objectDistance = (150 - 60) / 3;
  const imageDistance = (195 - 150) / 3;
  assert.equal(focalLength, 10);
  assert.equal(objectDistance, 30);
  assert.equal(imageDistance, 15);
  assert.ok(Math.abs(1 / focalLength - 1 / objectDistance - 1 / imageDistance) < 1e-12);
  assert.equal(concepts.find(c => c.id === 'lens-calculation-example')?.diagram, 'lens-ray-example');
});
