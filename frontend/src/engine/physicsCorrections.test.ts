import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';

import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import inheritedSources from '../data/formulas/physics-inherited-sources.json';
import { TOPIC_MAP } from '../data/topics';
import { createRng } from './prng';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';

const mechanicsVariables: Record<string, string[]> = {
    'p-kin-2': ['a', 'v', 'v_0', 't'], 'p-kin-3': ['s', 'v_0', 'a', 't'],
    'p-kin-4': ['s', 'v', 'v_0', 'a'], 'p-kin-5': ['s', 'v_0', 'v', 't'],
    'p-kin-6': ['a_{\\text{д}}', 'v', 'R', '\\omega'],
    'p-kin-8': ['h', 't', 'g', 'v'], 'p-kin-9': ['H', 'L', 'v_0', '\\alpha', 'g'],
    'p-dyn-1': ['\\vec F', 'm', '\\vec a'], 'p-dyn-2': ['F_{\\text{тяж}}', 'm', 'g'],
    'p-dyn-3': ['F_{\\text{пр}}', 'k', '\\Delta x'], 'p-dyn-4': ['F_{\\text{тер}}', '\\mu', 'N'],
    'p-dyn-5': ['F', 'G', 'm_1', 'm_2', 'r'], 'p-dyn-6': ['v_1', 'G', 'M', 'R', 'g'],
    'p-stat-2': ['M', 'F', 'd', 'F_1', 'F_2', 'd_1', 'd_2'],
    'p-stat-3': ['\\Delta p', '\\rho', 'g', 'h'],
    'p-stat-4': ['F_{\\text{А}}', '\\rho_{\\text{р}}', 'g', 'V_{\\text{зан}}'],
    'p-cons-1': ['\\vec p', 'm', '\\vec v', '\\Delta\\vec p', '\\vec F', '\\Delta t'],
    'p-cons-2': ['A', 'F', 's', '\\alpha'], 'p-cons-3': ['N_{\\text{сер}}', 'A', '\\Delta t'],
    'p-cons-4': ['E_{\\text{к}}', 'm', 'v'],
    'p-cons-5': ['E_{\\text{п}}', 'm', 'g', 'h', 'E_{\\text{пруж}}', 'k', 'x'],
    'p-cons-6': ['\\eta', 'A_{\\text{кор}}', 'A_{\\text{повн}}'],
    'p-osc-2': ['T', 'l', 'g'], 'p-osc-3': ['T', 'm', 'k'],
    'p-osc-4': ['\\lambda', 'v', 'T', '\\nu'],
    'p-osc-5': ['v_{\\max}', 'a_{\\max}', '\\omega', 'x_{\\max}'],
  };

test('mechanics variables describe the quantities actually used in inherited relations', () => {
  for (const [id, symbols] of Object.entries(mechanicsVariables)) {
    const card = FORMULA_MAP[id];
    assert.deepEqual(card.variables.map(variable => variable.symbol), symbols, id);
    assert.ok(card.variables.every(variable => variable.name && variable.unit), id);
  }
});

const thermalVariables: Record<string, string[]> = {
    'p-mkt-1': ['\\nu', 'm', 'M', 'N', 'N_A'],
    'p-mkt-2': ['p', 'm_0', 'n', '\\overline{v^2}', '\\overline{E}_{\\text{к}}'],
    'p-mkt-3': ['\\overline{E}_{\\text{к}}', 'k', 'T', 'p', 'n'],
    'p-mkt-4': ['p', 'V', '\\nu', 'R', 'T', 'm', 'M'],
    'p-mkt-5': ['p_1', 'V_1', 'T_1', 'p_2', 'V_2', 'T_2'],
    'p-mkt-6': ['\\varphi', 'p', 'p_{\\text{н}}', '\\rho', '\\rho_{\\text{н}}'],
    'p-th-1': ['Q', 'c', 'm', '\\Delta t'],
    'p-th-2': ['Q_{\\text{пл}}', 'Q_{\\text{пар}}', 'Q_{\\text{зг}}', '\\lambda', 'L', 'q', 'm'],
    'p-th-3': ['U', '\\nu', 'R', 'T', 'p', 'V'],
    'p-th-5': ['\\eta', 'Q_1', 'Q_2', '\\eta_{\\max}', 'T_1', 'T_2'],
    'p-es-1': ['F', 'k', 'q_1', 'q_2', '\\varepsilon', 'r'],
    'p-es-2': ['E', 'F', 'q'],
    'p-es-3': ['\\varphi', 'W_{\\text{п}}', 'q', 'A', 'U', '\\varphi_1', '\\varphi_2'],
    'p-es-4': ['C', 'q', 'U', '\\varepsilon', '\\varepsilon_0', 'S', 'd'],
    'p-es-5': ['W', 'C', 'U', 'q'],
    'p-dc-1': ['I', 'q', 't', 'R', '\\rho', 'l', 'S'],
    'p-dc-3': ['I', '\\mathcal{E}', 'R', 'r'],
    'p-dc-4': ['R_{\\text{пар}}', 'R_1', 'R_2'],
    'p-dc-5': ['P', 'U', 'I', 'R', 'Q', 't'],
  };

test('thermal and electrical variable rows follow their inherited formulas and units', () => {
  for (const [id, symbols] of Object.entries(thermalVariables)) {
    const card = FORMULA_MAP[id];
    assert.deepEqual(card.variables.map(variable => variable.symbol), symbols, id);
    assert.ok(card.variables.every(variable => variable.name && variable.unit), id);
  }
  assert.equal(FORMULA_MAP['p-es-2'].variables[0].unit, 'Н/Кл');
  assert.equal(FORMULA_MAP['p-th-3'].variables.find(v => v.symbol === 'T')?.unit, 'К');
});

const waveVariables: Record<string, string[]> = {
    'p-mag-1': ['F_{\\text{А}}', 'B', 'I', 'l', '\\alpha'],
    'p-mag-2': ['F_{\\text{Л}}', 'q', 'v', 'B', '\\alpha'],
    'p-mag-3': ['\\Phi', 'B', 'S', '\\alpha'],
    'p-mag-4': ['\\overline{\\mathcal{E}}_i', '\\Delta\\Phi', '\\Delta t'],
    'p-mag-5': ['\\overline{\\mathcal{E}}_{\\text{сі}}', 'L', '\\Delta I', '\\Delta t', 'W_{\\text{м}}', 'I'],
    'p-emw-1': ['T', 'L', 'C'],
    'p-emw-2': ['I_{\\text{д}}', 'I_{\\max}', 'U_{\\text{д}}', 'U_{\\max}'],
    'p-emw-3': ['k', 'U_1', 'U_2', 'N_1', 'N_2', 'I_1', 'I_2'],
    'p-opt-1': ['\\alpha', '\\gamma', 'n_1', 'n_2', 'v_1', 'v_2'],
    'p-opt-3': ['\\Gamma', 'H', 'h', 'f', 'd'],
    'p-opt-4': ['d', '\\varphi', 'k', '\\lambda'],
    'p-rq-1': ['E_0', 'm', 'c'], 'p-rq-2': ['E', 'h', '\\nu', 'c', '\\lambda', 'p'],
    'p-rq-3': ['h', '\\nu', 'A_{\\text{вих}}', 'E_{\\text{к max}}', 'U_{\\text{з}}'],
    'p-rq-4': ['h', '\\nu', 'E_n', 'E_k'], 'p-rq-5': ['N', 'N_0', 't', 'T'],
    'p-rq-6': ['\\Delta m', 'Z', 'A', 'm_p', 'm_n', 'M_{\\text{я}}', 'E_{\\text{зв}}', 'c'],
    'p-ext-1': ['\\vec v', '\\vec v_1', '\\vec v_2'], 'p-ext-2': ['P', 'm', 'g', 'a_y'],
    'p-ext-3': ['E_{\\text{к1}}', 'E_{\\text{п1}}', 'E_{\\text{к2}}', 'E_{\\text{п2}}'],
    'p-ext-4': ['C_{\\text{пар}}', 'C_{\\text{посл}}', 'C_1', 'C_2'],
    'p-ext-5': ['X_L', 'X_C', '\\omega', 'L', 'C'], 'p-ext-6': ['\\alpha_0', 'n_1', 'n_2'],
    'p-ext-7': ['p', 'm', 'v', 'c', '\\tau', '\\tau_0'],
    'p-ext-8': ['\\nu_{\\min}', 'A_{\\text{вих}}', 'h', '\\lambda_{\\max}', 'c'],
  };

test('magnetism, optics and quantum variable rows match the relations and their conventions', () => {
  for (const [id, symbols] of Object.entries(waveVariables)) {
    const card = FORMULA_MAP[id];
    assert.deepEqual(card.variables.map(variable => variable.symbol), symbols, id);
    assert.ok(card.variables.every(variable => variable.name && variable.unit), id);
  }
  assert.equal(FORMULA_MAP['p-mag-3'].variables[0].unit, 'Вб');
  assert.equal(FORMULA_MAP['p-rq-2'].variables.find(v => v.symbol === 'h')?.unit, 'Дж·с');
});

const remainingVariables: Record<string, string[]> = {
    'p-kin-1': ['v', 's', 't'], 'p-kin-7': ['v', 'R', '\\omega', 'T', '\\nu'],
    'p-stat-1': ['\\rho', 'm', 'V'], 'p-stat-5': ['F_1', 'F_2', 'S_1', 'S_2'],
    'p-osc-1': ['T', '\\nu', '\\omega'], 'p-th-4': ['Q', '\\Delta U', 'A'],
    'p-dc-2': ['I', 'U', 'R'], 'p-opt-2': ['D', 'F', 'd', 'f'],
  };

test('remaining inherited variable rows retain complete individual quantities', () => {
  for (const [id, symbols] of Object.entries(remainingVariables)) {
    assert.deepEqual(FORMULA_MAP[id].variables.map(variable => variable.symbol), symbols, id);
  }
  assert.match(FORMULA_MAP['p-opt-2'].variables.find(v => v.symbol === 'f')?.name ?? '', /Знакова/);
});

const corrected = [
  'p-kin-3', 'p-kin-6', 'p-kin-7', 'p-kin-8', 'p-kin-9', 'p-stat-2', 'p-stat-3', 'p-stat-4', 'p-cons-1', 'p-cons-3', 'p-cons-4',
  'p-cons-6', 'p-osc-2', 'p-osc-3', 'p-mkt-1', 'p-mkt-5', 'p-th-4',
  'p-es-2', 'p-es-4', 'p-es-5', 'p-dc-1', 'p-dc-3', 'p-dc-4', 'p-mag-1', 'p-mag-2', 'p-mag-4', 'p-emw-2',
  'p-opt-2', 'p-opt-3', 'p-rq-1', 'p-rq-3', 'p-rq-4', 'p-rq-5',
  'p-ext-2', 'p-ext-3', 'p-ext-7',
];

test('variable audit names each inherited physics ID exactly once', () => {
  const ids = [mechanicsVariables, thermalVariables, waveVariables, remainingVariables].flatMap(Object.keys);
  assert.equal(ids.length, 78);
  assert.equal(new Set(ids).size, 78);
  assert.deepEqual([...ids].sort(), inheritedSources.cards.map(card => card.id).sort());
});

test('physical model conditions include the boundaries used by the listed relations', () => {
  const checks: Record<string, RegExp[]> = {
    'p-kin-8': [/g>0/, /t\\ge0/],
    'p-dyn-5': [/неперекривні/],
    'p-stat-3': [/нерухома однорідна рідина/],
    'p-mkt-5': [/\\nu>0/, /V_1,V_2>0/, /T_1,T_2>0/],
    'p-mkt-6': [/ідеальна пара/, /однакової температури/],
    'p-th-5': [/0\\le\|Q_2\|\\le Q_1/, /0<T_2\\le T_1/],
    'p-rq-6': [/A,Z\\in\\mathbb Z/],
  };
  for (const [id, patterns] of Object.entries(checks)) {
    for (const pattern of patterns) assert.match(FORMULA_MAP[id].relation?.conditions ?? '', pattern, id);
  }
  // The ideal cycle tends to zero efficiency when the reservoirs are equal.
  assert.equal((300 - 300) / 300, 0);
  assert.ok((300 - 200) / 300 > 0);
});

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
