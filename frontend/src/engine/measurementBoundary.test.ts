import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { createRng } from './prng';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';

// The numerical checks below use the measurement definitions in the cited card sources,
// independently of the generator's correctOptionId.
test('measurement distractors remain false at admissible boundaries', () => {
  const cases = [
    {
      id: 'p-meas-1',
      wrong: 'c = 2\\frac{x_2-x_1}{n}',
      values: [[0, 2, 1], [-3, -1, 2], [0, 2, 1000]],
      evaluate: (x1: number, x2: number, n: number) => [(x2 - x1) / n, 2 * (x2 - x1) / n],
    },
    {
      id: 'p-meas-2',
      wrong: '\\Delta x = |x_{\\text{вим}}-x_{\\text{іст}}|+1\\,\\text{од. вим.}',
      values: [[0, 0, 0], [0, 2, 0], [-2, -1, 0]],
      evaluate: (measured: number, actual: number) => [Math.abs(measured - actual), Math.abs(measured - actual) + 1],
    },
    {
      id: 'p-meas-3',
      wrong: '\\varepsilon = \\frac{\\Delta x}{|x|}\\cdot100\\%+1\\%',
      values: [[2, 2, 0], [-2, 0, 0], [1000000, 0.01, 0]],
      evaluate: (x: number, delta: number) => [delta / Math.abs(x) * 100, delta / Math.abs(x) * 100 + 1],
    },
  ];
  const modes: FormulaMode[] = ['find_error', 'sapper_wire', 'treasure_quiz', 'tower_quiz'];
  for (const item of cases) {
    const card = FORMULA_MAP[item.id];
    assert.equal(card.wrongLatex, item.wrong);
    for (const [a, b, c] of item.values) {
      const [correct, wrong] = item.evaluate(a, b, c);
      assert.notEqual(correct, wrong, `${item.id}: ${a}, ${b}, ${c}`);
    }
    for (const mode of modes) {
      for (let seed = 1; seed <= 25; seed++) {
        const task = buildFormulaTask(mode, card, ALL_FORMULAS, createRng(seed), 0);
        assert.equal(task.options?.filter(option => option.label === item.wrong).length, 1);
        assert.equal(task.options?.filter(option => option.label === card.latex).length, 1);
      }
    }
  }
});
