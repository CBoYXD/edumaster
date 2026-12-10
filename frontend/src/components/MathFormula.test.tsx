import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { ALL_FORMULAS } from '../data/formulas';
import { splitConditionLatex } from './MathFormula';

test('condition clauses wrap at top-level separators without splitting grouped text', () => {
  assert.deepEqual(splitConditionLatex('x_{1,2}>0,\\;\\text{a, b};\\;y<0'), [
    'x_{1,2}>0,', '\\text{a, b};', 'y<0',
  ]);
  assert.deepEqual(splitConditionLatex('x>0'), ['x>0']);
  assert.deepEqual(splitConditionLatex('x>0,\\quad y>0'), ['x>0,', 'y>0']);
  assert.deepEqual(splitConditionLatex('x\\in\\left(0,\\;1\\right),\\;y>0'), [
    'x\\in\\left(0,\\;1\\right),', 'y>0',
  ]);
  assert.deepEqual(splitConditionLatex(''), []);
});

test('every catalog condition remains renderable when wrapped into clauses', () => {
  for (const card of ALL_FORMULAS) {
    const condition = card.relation?.conditions;
    if (!condition) continue;
    for (const part of splitConditionLatex(condition)) {
      assert.doesNotThrow(() => katex.renderToString(part, { throwOnError: true, strict: false }), `${card.id}: ${part}`);
    }
  }
});
