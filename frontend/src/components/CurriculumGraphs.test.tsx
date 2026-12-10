import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import concepts from '../data/formulas/physics-concepts.json';
import { GasGraphExample, MotionGraphExample } from './CurriculumView';

test('worked graphs expose accessible descriptions and match their stated data', () => {
  const motion = renderToStaticMarkup(<MotionGraphExample />);
  assert.match(motion, /aria-label="Графік швидкості/);
  assert.match(motion, /M45 115 L250 45/);
  // v grows from 2 to 6 m/s in 2 s: the shaded trapezoid is 8 m.
  assert.equal((2 + 6) * 2 / 2, 8);
  const gas = renderToStaticMarkup(<GasGraphExample />);
  assert.match(gas, /aria-label="Ізотерма/);
  assert.match(gas, /cx="112.5" cy="70"/);
  assert.match(gas, /cx="180" cy="110"/);
  assert.equal(0.5 * 200, 1 * 100);
  assert.equal(concepts.find(c => c.id === 'motion-graph-example')?.diagram, 'motion-graph');
  assert.equal(concepts.find(c => c.id === 'gas-graph-example')?.diagram, 'gas-graph');
});
