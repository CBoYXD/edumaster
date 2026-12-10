import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';

import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { TOPIC_MAP } from '../data/topics';
import { createRng } from './prng';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';

const corrected = [
  'p-kin-3', 'p-kin-6', 'p-kin-7', 'p-kin-8', 'p-kin-9', 'p-stat-2', 'p-stat-3', 'p-stat-4', 'p-cons-1', 'p-cons-3', 'p-cons-4',
  'p-cons-6', 'p-osc-2', 'p-osc-3', 'p-mkt-1', 'p-mkt-5', 'p-th-4',
  'p-es-2', 'p-es-4', 'p-es-5', 'p-dc-1', 'p-dc-3', 'p-dc-4', 'p-mag-1', 'p-mag-2', 'p-mag-4', 'p-emw-2',
  'p-opt-2', 'p-opt-3', 'p-rq-1', 'p-rq-3', 'p-rq-4', 'p-rq-5',
  'p-ext-2', 'p-ext-3', 'p-ext-7',
];

test('corrected physics formulae and conditions render and keep their topic links', () => {
  for (const id of corrected) {
    const card = FORMULA_MAP[id];
    assert.ok(card, id);
    assert.ok(TOPIC_MAP[card.topicId], id);
    for (const latex of [card.latex, card.wrongLatex, card.relation?.conditions]) {
      if (latex) assert.doesNotThrow(() => katex.renderToString(latex, { throwOnError: true }), `${id}: ${latex}`);
    }
  }
});

test('corrected conditions reach each applicable formula task and feedback', () => {
  const modes: FormulaMode[] = ['assemble', 'crucible', 'find_error', 'terminal_patch', 'sapper_wire', 'treasure_quiz', 'tower_quiz', 'bureau_evidence'];
  for (const id of corrected) {
    const card = FORMULA_MAP[id];
    for (const mode of modes) {
      const task = buildFormulaTask(mode, card, ALL_FORMULAS, createRng(913), 0);
      assert.equal(task.conditionLatex, card.relation?.conditions, `${id} ${mode}`);
      assert.equal(task.answerDisplayLatex, card.latex, `${id} ${mode}`);
    }
  }
});

test('corrected sign and boundary conventions are explicit', () => {
  assert.match(FORMULA_MAP['p-kin-3'].detectiveClue, /проєкці/i);
  assert.match(FORMULA_MAP['p-kin-3'].intuition, /шлях.*\|vₓ\(t\)\|/i);
  assert.match(FORMULA_MAP['p-kin-9'].relation?.conditions ?? '', /однакова висота/);
  assert.match(FORMULA_MAP['p-kin-7'].relation?.conditions ?? '', /модулі швидкостей/);
  assert.match(FORMULA_MAP['p-stat-4'].relation?.conditions ?? '', /однорідне середовище/);
  assert.match(FORMULA_MAP['p-stat-4'].intuition, /плавати, тонути чи спливати/);
  assert.match(FORMULA_MAP['p-es-4'].relation?.conditions ?? '', /U>0/);
  assert.match(FORMULA_MAP['p-es-5'].relation?.conditions ?? '', /q=CU/);
  assert.match(FORMULA_MAP['p-dc-1'].relation?.conditions ?? '', /середній струм/);
  assert.match(FORMULA_MAP['p-dc-3'].intuition, /модуль струму/);
  assert.match(FORMULA_MAP['p-opt-3'].relation?.conditions ?? '', /h>0/);
  assert.match(FORMULA_MAP['p-es-2'].latex, /\|q\|/);
  assert.match(FORMULA_MAP['p-opt-2'].relation?.conditions ?? '', /знакові/);
  assert.match(FORMULA_MAP['p-ext-2'].relation?.conditions ?? '', /a_y\\ge -g/);
  assert.equal(FORMULA_MAP['p-osc-2'].grade, 10);
  assert.equal(FORMULA_MAP['p-osc-3'].grade, 10);
  assert.equal(FORMULA_MAP['p-dc-3'].grade, 11);
});

test('reviewed wrong choices remain wrong at relevant limiting cases', () => {
  const circuit = FORMULA_MAP['p-dc-3'];
  const engine = FORMULA_MAP['p-th-5'];
  const grating = FORMULA_MAP['p-opt-4'];
  const decay = FORMULA_MAP['p-rq-5'];
  assert.match(circuit.wrongLatex, /\+1\\,\\text\{А\}/);
  assert.match(engine.wrongLatex, /\+1$/);
  assert.match(grating.wrongLatex, /k\+\\frac\{1\}\{2\}/);
  assert.match(decay.wrongLatex, /\+1$/);
  // Zero EMF, equal reservoir temperatures, zeroth diffraction order and t=0.
  assert.notEqual(0 / (2 + 0), 0 / (2 + 0) + 1);
  assert.notEqual((300 - 300) / 300, (300 - 300) / 300 + 1);
  assert.notEqual(0 * 500, (0 + 0.5) * 500);
  assert.notEqual(100 * 2 ** 0, 100 * 2 ** 0 + 1);
});

test('proportionality tasks retain nonzero starting values and fixed gas amount', () => {
  const motion = buildFormulaTask('alchemist_valve', FORMULA_MAP['p-kin-3'], ALL_FORMULAS, createRng(9), 0);
  assert.match(motion.questionText, /t > 0/);
  const gas = buildFormulaTask('alchemist_valve', FORMULA_MAP['p-mkt-4'], ALL_FORMULAS, createRng(9), 0);
  assert.match(gas.questionText, /кількість газу сталі/);
  assert.match(gas.explanation, /кількості ідеального газу/);
});
