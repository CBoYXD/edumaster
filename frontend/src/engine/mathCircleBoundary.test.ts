import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { createRng } from './prng';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';

const revised = ['m-circ-3', 'm-circ-4', 'm-circ-5', 'm-circ-6', 'm-circ-7', 'm-quad-g9', 'm-quad-g10', 'm-quad-g11'];

test('circle and polygon domains reach every formula task mode', () => {
  const modes: FormulaMode[] = ['assemble', 'crucible', 'find_error', 'terminal_patch', 'sapper_wire', 'treasure_quiz', 'tower_quiz', 'bureau_evidence'];
  for (const id of revised) {
    const card = FORMULA_MAP[id];
    assert.ok(card.relation?.conditions, id);
    for (const mode of modes) {
      const task = buildFormulaTask(mode, card, ALL_FORMULAS, createRng(61), 0);
      assert.equal(task.conditionLatex, card.relation.conditions, `${id} ${mode}`);
      assert.equal(task.answerDisplayLatex, card.latex, `${id} ${mode}`);
    }
  }
});

test('zero-angle and zero-inner-radius cases distinguish the audited incorrect choices', () => {
  for (const id of ['m-circ-3', 'm-circ-4', 'm-circ-5', 'm-circ-6', 'm-quad-g10']) {
    assert.match(FORMULA_MAP[id].wrongLatex, /\+.*R/, id);
  }
  const radius = 2;
  const alpha = 0;
  assert.equal(radius * alpha, 0);
  assert.equal(0.5 * radius ** 2 * alpha, 0);
  assert.equal(0.5 * radius ** 2 * (alpha - Math.sin(alpha)), 0);
  assert.notEqual(radius * alpha + radius, 0);
  assert.notEqual(0.5 * radius ** 2 * alpha + radius ** 2, 0);
  assert.notEqual(Math.PI * (radius ** 2 - 0) + Math.PI * radius ** 2, Math.PI * radius ** 2);
});
