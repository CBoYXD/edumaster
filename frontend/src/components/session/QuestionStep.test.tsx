import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import type { GameTask, FormulaItem } from '../../types/curriculum';
import { ALL_FORMULAS, FORMULA_MAP } from '../../data/formulas';
import { createRng } from '../../engine/prng';
import { buildFormulaTask, type FormulaMode } from '../../engine/taskGenerator';
import { QuestionStep } from './QuestionStep';
import { WORLD_THEMES } from './worldThemes';

function build(mode: FormulaMode, id: string, seed = 1): GameTask {
  const formula: FormulaItem | undefined = FORMULA_MAP[id];
  assert.ok(formula, `missing card ${id}`);
  return buildFormulaTask(mode, formula, ALL_FORMULAS, createRng(seed), 0);
}

function renderQuestion(task: GameTask): string {
  return renderToStaticMarkup(
    <QuestionStep
      world="terminal"
      theme={WORLD_THEMES.terminal}
      task={task}
      feedback={null}
      selectedTokens={[]}
      numericInput=""
      inputRef={{ current: null }}
      onSelectOption={() => {}}
      onAddToken={() => {}}
      onRemoveToken={() => {}}
      onClearTokens={() => {}}
      onSubmitTokens={() => {}}
      onNumericChange={() => {}}
      onKeyPress={() => {}}
      onErase={() => {}}
      onSubmitNumeric={() => {}}
      onInterrogationChoice={() => {}}
      onNext={() => {}}
    />,
  );
}

// KaTeX keeps the TeX source in <annotation encoding="application/x-tex">, so the rendered HTML
// carries the exact premise, connector and condition text.
test('the m-fsu-9 question renders the ⇔ premise and its b, d ≠ 0 condition', () => {
  const html = renderQuestion(build('terminal_patch', 'm-fsu-9'));
  assert.ok(html.includes('Умови:'), 'a condition row is rendered');
  assert.ok(html.includes('b \\ne 0'), 'the nonzero condition is in the rendered TeX');
  assert.ok(html.includes('\\iff'), 'the equivalence connector is rendered');
  assert.ok(!html.includes('= \\iff ='), 'no inserted equals sign beside the connector');
});

test('the p-kin-3 question renders its constant-acceleration condition and time-domain prompt', () => {
  const html = renderQuestion(build('sapper_wire', 'p-kin-3'));
  assert.ok(html.includes('a = \\text{const}'), 'the condition is rendered');
  assert.ok(html.includes('через час t'), 'the answer scope appears in the prompt');
});

test('a card without conditions renders no condition row (failure path)', () => {
  const html = renderQuestion(build('find_error', 'p-cons-2'));
  assert.ok(!html.includes('Умови:'));
});
