import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { MathFormula, splitConditionLatex } from './MathFormula';
import { referenceFormulaLayout } from './referenceFormulaLayout';
import { splitDisplayLatex } from '../engine/conditionLatex';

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

test('displayed statements wrap at safe boundaries and every fragment renders', () => {
  assert.deepEqual(splitDisplayLatex('a=b,\\quad c=d'), ['a', '=b,', 'c', '=d']);
  assert.deepEqual(splitDisplayLatex('x>0\\Rightarrow x^2>0'), ['x>0', '\\Rightarrow x^2>0']);
  assert.deepEqual(splitDisplayLatex('\\left(x\\Rightarrow y\\right)'), ['\\left(x\\Rightarrow y\\right)']);
  assert.deepEqual(splitDisplayLatex('\\begin{cases}x=1\\end{cases}\\Rightarrow y=2'), [
    '\\begin{cases}x=1\\end{cases}', '\\Rightarrow y', '=2',
  ]);
  for (const card of ALL_FORMULAS) {
    for (const part of splitDisplayLatex(card.latex)) {
      assert.doesNotThrow(() => katex.renderToString(part, { throwOnError: true, strict: false }), `${card.id}: ${part}`);
    }
  }
});

test('wrapped display retains the complete accessible formula', () => {
  const latex = 'a=b,\\quad c=d';
  const html = renderToStaticMarkup(createElement(MathFormula, { latex, displayMode: true }));
  assert.match(html, /aria-hidden="true"/);
  assert.ok(html.includes(`<annotation encoding="application/x-tex">${latex}</annotation>`));
});

test('multiline reference layouts render and keep the original accessible formula', () => {
  for (const id of ['m-vec-4', 'm-vec-10']) {
    const card = FORMULA_MAP[id];
    const visualLatex = referenceFormulaLayout(card);
    assert.ok(visualLatex, `missing layout for ${id}`);
    assert.doesNotThrow(() => katex.renderToString(visualLatex, { throwOnError: true }));
    const html = renderToStaticMarkup(createElement(MathFormula, {
      latex: card.latex, visualLatex, displayMode: true,
    }));
    const canonical = katex.renderToString(card.latex, { displayMode: true, output: 'mathml', throwOnError: false, strict: false, trust: false });
    assert.ok(html.includes(canonical), `${id} must expose the original math`);
    assert.match(html, /aria-hidden="true"/);
    assert.equal(referenceFormulaLayout({ id, latex: `${card.latex}+1` }), undefined);
  }
  assert.equal(referenceFormulaLayout({ id: 'unknown', latex: 'x=y' }), undefined);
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
