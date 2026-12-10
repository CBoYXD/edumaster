import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { createRng } from './prng';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';

// Power law and trigonometric quotient/periodicity: OpenStax Algebra and Trigonometry 2e,
// sections 6.5 and 9.1. Evaluate the authored alternatives independently of answer IDs.
test('logarithmic and trigonometric distractors remain false at valid boundaries', () => {
  const cases = [
    { id: 'm-log-5', wrong: '\\log_a(b^k) = k \\cdot \\log_a b + 1' },
    { id: 'm-trig-b19', wrong: '\\cot\\left(\\frac{\\pi}{2} + \\alpha\\right) = -\\tan\\alpha + 1' },
    { id: 'm-trig-b20', wrong: '\\sin(\\alpha + 2\\pi k) = \\sin\\alpha + 1' },
  ];
  for (const k of [-4, -1, 0, 1, 3]) {
    for (const [a, b] of [[2, 1], [0.5, 3], [10, 0.1]]) {
      const lhs = Math.log(b ** k) / Math.log(a);
      const rhs = k * Math.log(b) / Math.log(a);
      assert.ok(Math.abs(lhs - rhs) < 1e-10);
      assert.ok(Math.abs(lhs - (rhs + 1)) > 0.99);
    }
    for (const alpha of [-1, 0, 0.3, 1]) {
      const sine = Math.sin(alpha + 2 * Math.PI * k);
      assert.ok(Math.abs(sine - Math.sin(alpha)) < 1e-12);
      assert.ok(Math.abs(sine - (Math.sin(alpha) + 1)) > 0.99);
      const cot = Math.cos(Math.PI / 2 + alpha) / Math.sin(Math.PI / 2 + alpha);
      assert.ok(Math.abs(cot + Math.tan(alpha)) < 1e-12);
      assert.ok(Math.abs(cot - (-Math.tan(alpha) + 1)) > 0.99);
    }
  }
  const card = FORMULA_MAP['m-trig-b19'];
  assert.equal(card.relation?.conditions, '\\alpha \\ne \\frac{\\pi}{2} + \\pi k,\\; k \\in \\mathbb{Z}');
  assert.ok(Math.abs(Math.cos(0)) > 1e-12);
  assert.ok(Math.abs(Math.cos(Math.PI / 2)) < 1e-12);

  const modes: FormulaMode[] = ['find_error', 'sapper_wire', 'treasure_quiz', 'tower_quiz'];
  for (const item of cases) {
    const formula = FORMULA_MAP[item.id];
    assert.equal(formula.wrongLatex, item.wrong);
    for (const mode of modes) for (let seed = 1; seed <= 25; seed++) {
      const task = buildFormulaTask(mode, formula, ALL_FORMULAS, createRng(seed), 0);
      assert.equal(task.conditionLatex, formula.relation?.conditions);
      assert.equal(task.options?.filter(option => option.label === item.wrong).length, 1);
      assert.equal(task.options?.filter(option => option.label === formula.latex).length, 1);
    }
  }
});
