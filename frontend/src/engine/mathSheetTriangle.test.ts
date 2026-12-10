import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { createRng } from './prng';
import { buildFormulaTask } from './taskGenerator';

test('right triangle sheet relations name their sides and remain distinct at 45 degrees', () => {
  const cases = [
    ['m-tri-27', '\\sin\\alpha = \\frac{a}{c}'],
    ['m-tri-28', '\\cos\\alpha = \\frac{b}{c}'],
    ['m-tri-29', '\\tan\\alpha = \\frac{a}{b}'],
  ] as const;
  const leg = 1;
  const hypotenuse = Math.sqrt(2);
  const correct = [leg / hypotenuse, leg / hypotenuse, leg / leg];
  for (const [index, [id, latex]] of cases.entries()) {
    const card = FORMULA_MAP[id];
    assert.equal(card.latex, latex);
    assert.equal(card.wrongLatex, `${latex}+1`);
    assert.notEqual(correct[index], correct[index] + 1);
    assert.match(card.relation?.conditions ?? '', /проти.*гіпотенуза/);
    assert.doesNotThrow(() => katex.renderToString(card.relation!.conditions!, { throwOnError: true }));
    const task = buildFormulaTask('find_error', card, ALL_FORMULAS, createRng(42), index);
    assert.equal(task.conditionLatex, card.relation?.conditions);
    assert.equal(task.answerDisplayLatex, card.latex);
  }
});

test('two true hypotenuse-half facts cannot distract from each other', () => {
  const radius = FORMULA_MAP['m-tri-11'];
  const median = FORMULA_MAP['m-tri-30'];
  assert.equal(radius.answerFamily, median.answerFamily);
  assert.ok(radius.answerFamily);
  for (let seed = 0; seed < 100; seed++) {
    for (const [target, alternative] of [[radius, median], [median, radius]]) {
      const task = buildFormulaTask('treasure_quiz', target, ALL_FORMULAS, createRng(seed), 0);
      assert.ok(!task.options?.some(option => option.label === alternative.latex), `${target.id}: ${seed}`);
    }
  }
});
