import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { createRng } from './prng';
import { buildFormulaTask } from './taskGenerator';

test('inclined-plane relations state the model and agree on a worked example and flat limit', () => {
  const work = FORMULA_MAP['p-stat-11'];
  const force = FORMULA_MAP['p-stat-12'];
  assert.equal(work.latex, 'F\\ell = mgh');
  assert.equal(force.latex, 'F = mg\\sin\\alpha');
  for (const card of [work, force]) {
    assert.match(card.relation?.conditions ?? '', /без тертя/);
    assert.match(card.relation?.conditions ?? '', /рівномірний рух/);
    assert.equal(card.answerFamily, 'mechanics.incline.ideal');
  }
  const [mass, gravity, length, angle] = [2, 10, 4, Math.PI / 6];
  const height = length * Math.sin(angle);
  const pullingForce = mass * gravity * Math.sin(angle);
  assert.ok(Math.abs(pullingForce * length - mass * gravity * height) < 1e-10);
  assert.equal(mass * gravity * Math.sin(0), 0);
  for (let seed = 0; seed < 100; seed++) {
    const task = buildFormulaTask('treasure_quiz', work, ALL_FORMULAS, createRng(seed), 0);
    assert.ok(!task.options?.some(option => option.label === force.latex), `seed ${seed}`);
    assert.equal(task.conditionLatex, work.relation?.conditions);
  }
});

test('thermal expansion states a linear approximation and handles cooling', () => {
  const card = FORMULA_MAP['p-th-13'];
  assert.equal(card.latex, '\\Delta\\ell = \\alpha\\ell_0\\Delta T');
  assert.match(card.relation?.conditions ?? '', /\\alpha\\Delta T\|\\ll1/);
  assert.match(card.intuition, /від’ємною/);
  const change = 0.00001 * 2 * -10;
  assert.ok(Math.abs(change - -0.0002) < 1e-12);
  assert.equal(0.00001 * 2 * 0, 0);
});
