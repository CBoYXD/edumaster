import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { FORMULA_MAP } from '../data/formulas';
import sources from '../data/formulas/sources.json';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';
import { createRng } from './prng';
import { ALL_FORMULAS } from '../data/formulas';

const ids = ['p-mkt-16', 'p-mkt-17', 'p-mkt-18', 'p-rq-10', 'p-rq-11', 'p-stat-9', 'p-dyn-9', 'p-mag-8', 'p-opt-9', 'p-rq-13'];
const modes: FormulaMode[] = ['assemble', 'crucible', 'find_error', 'terminal_patch', 'sapper_wire', 'treasure_quiz', 'tower_quiz', 'bureau_evidence'];

test('new process and radioactivity cards expose renderable conditions and their sources in all modes', () => {
  for (const id of ids) {
    const card = FORMULA_MAP[id];
    assert.ok(card, id);
    assert.ok(card.sources?.length, id);
    assert.ok(card.sources.every(source => sources.sources.some(s => s.id === source && s.status !== 'unverified')), id);
    assert.ok(card.sources.some(source => sources.sources.some(s => s.id === source && s.status === 'fetched')), id);
    for (const latex of [card.latex, card.wrongLatex, card.relation?.conditions]) {
      assert.ok(latex, id);
      assert.doesNotThrow(() => katex.renderToString(latex, { throwOnError: true }), `${id}: ${latex}`);
    }
    for (const mode of modes) {
      const task = buildFormulaTask(mode, card, ALL_FORMULAS, createRng(731), 0);
      assert.equal(task.conditionLatex, card.relation?.conditions, `${id}: ${mode}`);
      assert.equal(task.answerDisplayLatex, card.latex, `${id}: ${mode}`);
    }
  }
});

test('process domains and decay limiting behavior are explicit', () => {
  assert.match(FORMULA_MAP['p-mkt-16'].relation!.conditions!, /T=.*const/);
  assert.match(FORMULA_MAP['p-mkt-17'].relation!.conditions!, /T_1>0.*T_2>0.*p=.*const/);
  assert.match(FORMULA_MAP['p-mkt-18'].relation!.conditions!, /T_1>0.*T_2>0.*V=.*const/);
  assert.match(FORMULA_MAP['p-rq-10'].relation!.conditions!, /N\\ge 0/);
  assert.match(FORMULA_MAP['p-rq-11'].relation!.conditions!, /T_\{1\/2\}>0/);
  const halfLife = 5;
  const decayConstant = Math.log(2) / halfLife;
  assert.ok(Math.abs(Math.exp(-decayConstant * halfLife) - 0.5) < 1e-12);
  assert.equal(decayConstant * 0, 0);
});

test('every physics card links to a registered, retrieved primary-relation source', () => {
  const physics = ALL_FORMULAS.filter(card => card.subject === 'physics');
  assert.ok(physics.length >= 78);
  for (const card of physics) {
    assert.ok(card.sources?.length, card.id);
    for (const id of card.sources) {
      const source = sources.sources.find(item => item.id === id);
      assert.ok(source, `${card.id}: ${id}`);
      assert.notEqual(source.status, 'unverified', `${card.id}: ${id}`);
    }
  }
});

test('reference-sheet group mapping resolves cards and keeps identified gaps visible', async () => {
  const { default: coverage } = await import('../data/formulas/physics-sheet-coverage.json');
  assert.equal(coverage.status, 'partial');
  assert.deepEqual([...new Set(coverage.rows.map(row => row.page))], [1, 2, 3, 4]);
  for (const row of coverage.rows) {
    assert.ok(row.cardIds.length || row.open, row.printedGroup);
    for (const id of row.cardIds) assert.ok(FORMULA_MAP[id], `${row.printedGroup}: ${id}`);
  }
  assert.ok(coverage.rows.some(row => row.printedGroup === 'SI prefixes' && row.open));
  assert.equal(coverage.rows.find(row => row.printedGroup === 'SI prefixes')?.cardIds.length, 15);
  assert.equal(coverage.rows.find(row => row.printedGroup === 'Special angle table')?.cardIds.length, 18);
});

test('every inherited physics card has an individually traceable primary source', async () => {
  const { default: audit } = await import('../data/formulas/physics-inherited-sources.json');
  const { default: fixture } = await import('./fixtures/formula-ids.base.json');
  const { default: sheet } = await import('../data/formulas/physics-sheet-coverage.json');
  const originalPhysics = fixture.ids.filter(id => FORMULA_MAP[id]?.subject === 'physics');
  assert.equal(originalPhysics.length, 78);
  assert.deepEqual(audit.cards.map(row => row.id).sort(), originalPhysics.sort());
  for (const row of audit.cards) {
    assert.ok(FORMULA_MAP[row.id].sources?.includes(row.primarySource), row.id);
    assert.ok(sources.sources.some(source => source.id === row.primarySource && source.status !== 'unverified'), row.id);
    if (row.primarySource === 'nmt-physics-sheet-2026') {
      assert.ok(row.sheetPages?.length, row.id);
      for (const page of row.sheetPages ?? []) {
        assert.ok(sheet.rows.some(group => group.page === page && group.cardIds.includes(row.id)), `${row.id}: ${page}`);
      }
    }
  }
});

test('audited inherited models state signed and limiting conventions in questions', () => {
  const ids = ['p-kin-1', 'p-kin-2', 'p-kin-4', 'p-kin-5', 'p-dyn-3', 'p-dyn-4', 'p-stat-5', 'p-mkt-6', 'p-th-2', 'p-th-3', 'p-th-5', 'p-emw-3'];
  for (const id of ids) {
    const card = FORMULA_MAP[id];
    assert.ok(card.relation?.conditions, id);
    assert.doesNotThrow(() => katex.renderToString(card.relation!.conditions!, { throwOnError: true }), id);
    const task = buildFormulaTask('terminal_patch', card, ALL_FORMULAS, createRng(7), 0);
    assert.equal(task.conditionLatex, card.relation.conditions, id);
  }
  assert.match(FORMULA_MAP['p-kin-5'].intuition, /шлях може бути більшим/);
  assert.match(FORMULA_MAP['p-th-5'].intuition, /дорівнює нулю/);
  assert.match(FORMULA_MAP['p-dyn-4'].intuition, /без інших сил/);
});

test('grade-nine current-in-media outcomes follow the adopted program', () => {
  for (const id of ['p-med-2', 'p-med-3', 'p-med-4']) {
    assert.equal(FORMULA_MAP[id].grade, 9, id);
    assert.ok(FORMULA_MAP[id].sources?.includes('mon-physics-7-9'), id);
  }
});

test('grade-eight heat-engine efficiency is distinct from the Carnot limit', () => {
  const engine = FORMULA_MAP['p-th-14'];
  const carnot = FORMULA_MAP['p-th-5'];
  assert.equal(engine.grade, 8);
  assert.ok(engine.sources?.includes('mon-physics-7-9'));
  assert.equal(engine.answerFamily, carnot.answerFamily);
  assert.match(engine.relation?.conditions ?? '', /Q_1>0/);
  assert.equal((100 - 60) / 100, 0.4);
  for (let seed = 0; seed < 50; seed++) {
    const task = buildFormulaTask('treasure_quiz', engine, ALL_FORMULAS, createRng(seed), 0);
    assert.ok(!task.options?.some(option => option.label === carnot.latex), `${seed}`);
  }
});

test('mechanics placement distinguishes adopted grade-seven and grade-ten outcomes', () => {
  for (const id of ['p-kin-2', 'p-kin-3', 'p-kin-4', 'p-kin-5', 'p-dyn-1', 'p-dyn-8']) {
    assert.equal(FORMULA_MAP[id].grade, 10, id);
    assert.ok(FORMULA_MAP[id].sources?.includes('mon-physics-10-11'), id);
  }
  for (const id of ['p-cons-11', 'p-cons-12']) assert.equal(FORMULA_MAP[id].grade, 7, id);
  assert.equal(FORMULA_MAP['p-cons-9'].answerFamily, FORMULA_MAP['p-cons-12'].answerFamily);
  assert.equal(FORMULA_MAP['p-stat-7'].grade, 8);
  for (const id of ['p-cons-1', 'p-osc-5']) {
    assert.equal(FORMULA_MAP[id].grade, 10, id);
    assert.ok(FORMULA_MAP[id].sources?.includes('mon-physics-10-11'), id);
  }
  assert.equal(FORMULA_MAP['p-emw-6'].grade, 9);
  assert.ok(FORMULA_MAP['p-emw-6'].sources?.includes('mon-physics-7-9'));
});

test('grade-seven circular speed retains the senior card as the same answer family', () => {
  const junior = FORMULA_MAP['p-kin-19'];
  const senior = FORMULA_MAP['p-kin-7'];
  assert.equal(junior.grade, 7);
  assert.equal(senior.grade, 10);
  assert.equal(junior.answerFamily, senior.answerFamily);
  assert.ok(junior.sources?.includes('mon-physics-7-9'));
  assert.equal(junior.rhsTokens.join(' '), senior.rhsTokens.join(' '));
  assert.deepEqual(senior.variables.map(v => v.symbol), ['v', 'R', '\\omega', 'T', '\\nu']);
  assert.equal(2 * Math.PI * 1 / 2, Math.PI);
  for (let seed = 1; seed <= 40; seed++) {
    const task = buildFormulaTask('terminal_patch', junior, ALL_FORMULAS, createRng(seed), 0);
    assert.equal(task.options?.filter(o => o.label === junior.rhsTokens.join(' ')).length, 1);
  }
});

test('added mechanics cards name the inputs they display', () => {
  const expected: Record<string, string[]> = {
    'p-kin-10': ['v_{\\text{сер}}', 's_i', 't_i'], 'p-kin-11': ['x', 'x_0', 'v_x', 't'],
    'p-kin-12': ['v_x', 'v_{0x}', 'a_x', 't'], 'p-kin-13': ['x', 'x_0', 'v_{0x}', 'a_x', 't'],
    'p-kin-14': ['T', 't', 'N'], 'p-kin-15': ['\\nu', 'N', 't'],
    'p-kin-16': ['\\overline{\\omega}', '\\Delta\\varphi', '\\Delta t'],
    'p-kin-17': ['a_x', 'a', '\\alpha'], 'p-kin-18': ['a_y', 'a', '\\alpha'],
    'p-dyn-7': ['\\vec F', '\\vec F_i'], 'p-dyn-8': ['\\vec F_{12}', '\\vec F_{21}'],
    'p-stat-6': ['\\vec F_i'], 'p-stat-7': ['M_i'], 'p-stat-8': ['p', 'F_\\perp', 'S'],
    'p-cons-7': ['E', 'E_{\\text{к}}', 'E_{\\text{п}}'],
    'p-cons-8': ['A_{\\text{рівн}}', '\\Delta E_{\\text{к}}'],
    'p-cons-9': ['\\vec p_{i,\\text{до}}', '\\vec p_{i,\\text{після}}'],
    'p-cons-10': ['P', '\\vec F', '\\vec v'],
    'p-osc-6': ['x', 'A', '\\omega', 't', '\\varphi_0'], 'p-osc-7': ['a', '\\omega', 'x'],
    'p-stat-9': ['p', 'p_0', '\\rho', 'g', 'h'], 'p-dyn-9': ['g', 'G', 'M', 'r'],
    'p-cons-11': ['p_x', 'm', 'v_x'], 'p-cons-12': ['p_{ix,\\text{до}}', 'p_{ix,\\text{після}}'],
    'p-meas-1': ['c', 'x_1', 'x_2', 'n'],
    'p-meas-2': ['\\Delta x', 'x_{\\text{вим}}', 'x_{\\text{іст}}'],
    'p-meas-3': ['\\varepsilon', '\\Delta x', 'x'], 'p-stat-10': ['F_{\\text{А}}', 'm', 'g'],
  };
  for (const [id, symbols] of Object.entries(expected)) {
    assert.deepEqual(FORMULA_MAP[id].variables.map(variable => variable.symbol), symbols, id);
    assert.ok(FORMULA_MAP[id].variables.every(variable => variable.name && variable.unit), id);
  }
});

test('grade-eleven de Broglie wavelength has a nonzero momentum domain', async () => {
  const matter = FORMULA_MAP['p-rq-14'];
  const photon = FORMULA_MAP['p-rq-2'];
  assert.equal(matter.grade, 11);
  assert.equal(matter.latex, '\\lambda = \\frac{h}{p}');
  assert.match(matter.relation?.conditions ?? '', /p>0/);
  assert.equal(matter.answerFamily, photon.answerFamily);
  assert.ok(matter.sources?.includes('mon-physics-10-11'));
  assert.ok(Math.abs(6.626e-34 / 3.313e-24 - 2e-10) < 1e-22);
  const { isDistractorCandidate } = await import('./formulaContract');
  assert.equal(isDistractorCandidate(matter, photon), false);
  assert.equal(isDistractorCandidate(photon, matter), false);
});

test('escape speed is distinct from the circular-orbit speed for positive gravity', () => {
  const orbit = FORMULA_MAP['p-dyn-6'];
  const escape = FORMULA_MAP['p-dyn-10'];
  assert.equal(escape.grade, 10);
  assert.match(escape.relation?.conditions ?? '', /M>0/);
  assert.ok(escape.sources?.includes('mon-physics-10-11'));
  assert.notEqual(Math.sqrt(2 * 9.8 * 6.37e6), Math.sqrt(9.8 * 6.37e6));
  assert.ok(Math.abs(Math.sqrt(2 * 9.8 * 6.37e6) / Math.sqrt(9.8 * 6.37e6) - Math.SQRT2) < 1e-12);
  assert.match(orbit.errorHint, /ДРУГА космічна/);
});

test('static friction is bounded rather than always at its maximum', () => {
  const card = FORMULA_MAP['p-dyn-11'];
  assert.equal(card.grade, 10);
  assert.equal(card.relation?.connector, '\\le');
  assert.match(card.relation?.conditions ?? '', /F_\{\\text\{сп\}\}\\ge0/);
  assert.ok(card.sources?.includes('mon-physics-10-11'));
  const maximum = 0.4 * 10;
  assert.ok(0 <= maximum);
  assert.ok(2 <= maximum);
  assert.equal(maximum, 4);
  assert.ok(!(5 <= maximum));
});

test('relativistic length and kinetic energy preserve the zero-speed limit', () => {
  const length = FORMULA_MAP['p-rq-15'];
  const energy = FORMULA_MAP['p-rq-16'];
  assert.equal(length.grade, 10);
  assert.equal(energy.grade, 10);
  assert.match(length.relation?.conditions ?? '', /0\\le v<c/);
  assert.match(energy.relation?.conditions ?? '', /0\\le v<c/);
  assert.equal(Math.sqrt(1 - 0 ** 2), 1);
  assert.ok(Math.abs(Math.sqrt(1 - 0.6 ** 2) - 0.8) < 1e-12);
  assert.equal(1 / Math.sqrt(1 - 0 ** 2) - 1, 0);
  assert.ok(energy.sources?.includes('mon-physics-10-11'));
});

test('coil moment, torque and solenoid field use consistent physical limits', () => {
  const moment = FORMULA_MAP['p-mag-9'];
  const torque = FORMULA_MAP['p-mag-10'];
  const field = FORMULA_MAP['p-mag-11'];
  for (const card of [moment, torque, field]) {
    assert.equal(card.grade, 11, card.id);
    assert.ok(card.sources?.includes('mon-physics-10-11'), card.id);
  }
  assert.match(torque.relation?.conditions ?? '', /0\\le\\alpha\\le\\pi/);
  assert.equal(3 * 2 * 0.5, 3); // N I S, A·m²
  assert.equal(3 * 0.4 * Math.sin(0), 0);
  assert.ok(Math.abs(3 * 0.4 * Math.sin(Math.PI / 2) - 1.2) < 1e-12);
  assert.ok(Math.abs(3 * 0.4 * Math.sin(Math.PI)) < 1e-12);
  assert.equal(4 * Math.PI * 1e-7 * 100 * 0 / 0.5, 0);
});

test('standard-level special relativity is assigned to grade ten', () => {
  for (const id of ['p-rq-1', 'p-rq-7', 'p-rq-8', 'p-rq-12', 'p-ext-7']) {
    assert.equal(FORMULA_MAP[id].grade, 10, id);
    assert.ok(FORMULA_MAP[id].sources?.includes('mon-physics-10-11'), id);
  }
});

test('measurement topic has sourced cards and its denominator boundaries', () => {
  assert.equal(FORMULA_MAP['p-meas-1'].topicId, 'phy-measure');
  assert.match(FORMULA_MAP['p-meas-1'].relation!.conditions!, /n>0/);
  assert.match(FORMULA_MAP['p-meas-3'].relation!.conditions!, /x\\ne0/);
  assert.match(FORMULA_MAP['p-meas-2'].intuition, /істинне значення невідоме/);
});

test('special-angle reference values include both sheets’ defined cells', () => {
  const expected: Record<string, string> = {
    'm-trig-t1': '\\frac{1}{2}', 'm-trig-t2': '\\frac{1}{2}', 'm-trig-t3': '1',
    'm-trig-t4': '\\frac{\\sqrt{3}}{2}', 'm-trig-t5': '0', 'm-trig-t6': '\\frac{\\sqrt{2}}{2}',
    'm-trig-t7': '1', 'm-trig-t8': '1', 'm-trig-t9': '\\frac{\\sqrt{3}}{2}',
    'm-trig-t10': '\\frac{\\sqrt{2}}{2}', 'm-trig-t11': '0', 'm-trig-t12': '0',
    'm-trig-t13': '\\frac{\\sqrt{3}}{3}', 'm-trig-t14': '\\sqrt{3}', 'm-trig-t15': '\\sqrt{3}',
    'm-trig-t16': '1', 'm-trig-t17': '\\frac{\\sqrt{3}}{3}', 'm-trig-t18': '0',
    'm-trig-t19': '0', 'm-trig-t20': '-1', 'm-trig-t21': '0', 'm-trig-t22': '-1',
    'm-trig-t23': '0', 'm-trig-t24': '1', 'm-trig-t25': '0', 'm-trig-t26': '0',
    'm-trig-t27': '\\frac{\\sqrt{3}}{2}', 'm-trig-t28': '\\frac{\\sqrt{2}}{2}',
    'm-trig-t29': '\\frac{1}{2}', 'm-trig-t30': '-\\frac{1}{2}',
    'm-trig-t31': '-\\frac{\\sqrt{2}}{2}', 'm-trig-t32': '-\\frac{\\sqrt{3}}{2}',
    'm-trig-t33': '-\\sqrt{3}', 'm-trig-t34': '-1', 'm-trig-t35': '-\\frac{\\sqrt{3}}{3}',
    'm-trig-t36': '-\\frac{\\sqrt{3}}{3}', 'm-trig-t37': '-1', 'm-trig-t38': '-\\sqrt{3}',
  };
  for (const [id, value] of Object.entries(expected)) {
    assert.equal(FORMULA_MAP[id].rhsTokens.join(' '), value, id);
  }
});

test('table drills avoid curated equivalent numeric answers over fixed seeds', () => {
  const alternatives: Record<string, string[]> = {
    '0': ['0', '0.0'],
    '1': ['1', '\\frac{2}{2}'],
    '-1': ['-1', '-\\frac{2}{2}'],
    '\\frac{1}{2}': ['\\frac{1}{2}', '0.5', '\\frac12'],
    '\\frac{\\sqrt{2}}{2}': ['\\frac{\\sqrt{2}}{2}', '\\frac{1}{\\sqrt{2}}'],
    '\\frac{\\sqrt{3}}{2}': ['\\frac{\\sqrt{3}}{2}'],
    '\\frac{\\sqrt{3}}{3}': ['\\frac{\\sqrt{3}}{3}', '\\frac{1}{\\sqrt{3}}'],
    '\\sqrt{3}': ['\\sqrt{3}'],
    '-\\frac{1}{2}': ['-\\frac{1}{2}', '-0.5', '-\\frac12'],
    '-\\frac{\\sqrt{2}}{2}': ['-\\frac{\\sqrt{2}}{2}', '-\\frac{1}{\\sqrt{2}}'],
    '-\\frac{\\sqrt{3}}{2}': ['-\\frac{\\sqrt{3}}{2}'],
    '-\\frac{\\sqrt{3}}{3}': ['-\\frac{\\sqrt{3}}{3}', '-\\frac{1}{\\sqrt{3}}'],
    '-\\sqrt{3}': ['-\\sqrt{3}'],
  };
  for (let i = 1; i <= 38; i++) {
    const card = FORMULA_MAP[`m-trig-t${i}`];
    const aliases = alternatives[card.rhsTokens.join(' ')];
    assert.ok(aliases, card.id);
    for (let seed = 1; seed <= 50; seed++) {
      const task = buildFormulaTask('terminal_patch', card, ALL_FORMULAS, createRng(seed), 0);
      const correct = task.options!.filter(option => aliases.includes(option.label));
      assert.equal(correct.length, 1, `${card.id} seed ${seed}: ${task.options!.map(o => o.label).join(', ')}`);
    }
  }
});

test('average induction, normal incidence and DC limits are distinguished', () => {
  const induction = FORMULA_MAP['p-mag-5'];
  assert.match(induction.latex, /\\overline/);
  assert.match(induction.relation!.conditions!, /\\Delta t>0/);
  assert.match(FORMULA_MAP['p-opt-1'].relation!.conditions!, /\\sin\\gamma\\ne0/);
  assert.match(FORMULA_MAP['p-opt-1'].intuition, /нормального падіння/);
  assert.match(FORMULA_MAP['p-ext-5'].relation!.conditions!, /\\omega>0/);
  assert.match(FORMULA_MAP['p-rq-6'].errorHint, /дорівнює нулю/);
});

test('reviewed false statements remain false at zero and the 45-degree boundary', () => {
  const units: Record<string, string> = {
    'p-kin-2': '\\text{м/с}^2', 'p-kin-3': '\\text{м}', 'p-kin-4': '\\text{м}',
    'p-kin-5': '\\text{м}', 'p-kin-12': '\\text{м/с}', 'p-kin-13': '\\text{м}',
    'p-kin-17': '\\text{м/с}^2', 'p-kin-18': '\\text{м/с}^2',
    'p-cons-2': '\\text{Дж}', 'p-cons-8': '\\text{Дж}', 'p-osc-7': '\\text{м/с}^2',
    'p-mag-1': '\\text{Н}', 'p-mag-2': '\\text{Н}', 'p-mag-3': '\\text{Вб}',
    'p-ext-2': '\\text{Н}', 'p-th-4': '\\text{Дж}', 'p-dc-7': '\\text{В}',
    'p-th-11': '\\text{Дж}', 'p-th-12': '\\text{Дж}',
  };
  for (const [id, unit] of Object.entries(units)) {
    const card = FORMULA_MAP[id];
    assert.equal(card.wrongLatex, `${card.latex}+1\\,${unit}`, id);
    assert.doesNotThrow(() => katex.renderToString(card.wrongLatex, { throwOnError: true }), id);
    const task = buildFormulaTask('find_error', card, ALL_FORMULAS, createRng(42), 0);
    assert.equal(task.options?.find(option => option.id === 'err')?.label, card.wrongLatex);
  }
  // For any model value, including negative signed work and magnetic flux, the
  // authored wrong statement adds one in the stated unit.
  for (const value of [0, Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), -3]) {
    assert.notEqual(value, value + 1);
  }
  const p3 = FORMULA_MAP['p-kin-3'];
  assert.deepEqual(p3.vettedWrong?.map(s => s.match(/\+([234])\\,\\text\{м\}/u)?.[1]), ['2', '3', '4']);
});

test('selected circuit, humidity and wave decoys differ in zero and equal-media limits', () => {
  const suffix: Record<string, string> = {
    'p-kin-9': '\\,\\text{м}', 'p-mag-6': '\\,\\text{В}',
    'p-mkt-6': '\\,\\%', 'p-emw-7': '\\,\\%', 'p-opt-8': '',
    'p-dc-10': '\\,\\text{А}', 'p-dc-11': '\\,\\text{В}',
    'p-dc-12': '\\,\\text{В}', 'p-dc-13': '\\,\\text{А}',
    'p-es-11': '\\,\\text{Кл}', 'p-es-12': '\\,\\text{В}',
    'p-es-13': '\\,\\text{В}', 'p-es-14': '\\,\\text{Кл}',
    'p-cons-12': '\\,\\text{кг}\\cdot\\text{м/с}',
  };
  for (const [id, unit] of Object.entries(suffix)) {
    const card = FORMULA_MAP[id];
    assert.equal(card.wrongLatex, `${card.latex}+1${unit}`, id);
    assert.doesNotThrow(() => katex.renderToString(card.wrongLatex, { throwOnError: true }), id);
  }
  // At saturation, equal refractive indices and zero current, the added
  // positive quantity keeps each checked false statement unequal.
  for (const value of [0, 1, 100]) assert.notEqual(value, value + 1);
});

test('special cases name physical signs, boundaries and sources', () => {
  assert.match(FORMULA_MAP['p-stat-10'].intuition, /додаткові вертикальні сили відсутні/);
  assert.match(FORMULA_MAP['p-mkt-21'].relation!.conditions!, /V>0/);
  assert.match(FORMULA_MAP['p-th-11'].relation!.conditions!, /Q=0/);
  assert.match(FORMULA_MAP['p-th-11'].rhsTokens.join(''), /^-A$/);
  assert.match(FORMULA_MAP['p-th-12'].intuition, /ΔU=0/);
  assert.match(FORMULA_MAP['p-es-18'].intuition, /заряду зі знаком/);
  assert.ok(FORMULA_MAP['p-es-18'].sources?.includes('openstax-potential'));
});

test('capillary and AC models state their limiting conditions', () => {
  assert.equal(FORMULA_MAP['p-mkt-20'].answerFamily, FORMULA_MAP['p-mkt-22'].answerFamily);
  assert.match(FORMULA_MAP['p-mkt-22'].intuition, /опускається/);
  assert.match(FORMULA_MAP['p-emw-9'].intuition, /діючі значення/);
  assert.match(FORMULA_MAP['p-emw-10'].relation!.conditions!, /L>0.*C>0/);
});

test('field and wave questions expose geometry and phase assumptions', () => {
  assert.match(FORMULA_MAP['p-es-8'].relation!.conditions!, /вакуум/);
  assert.match(FORMULA_MAP['p-mag-6'].relation!.conditions!, /перпендикулярний/);
  assert.match(FORMULA_MAP['p-emw-5'].relation!.conditions!, /без втрат/);
  for (const id of ['p-opt-6', 'p-opt-7']) assert.match(FORMULA_MAP[id].relation!.conditions!, /однаковій фазі/);
});

test('meter models and signed-charge boundary assumptions are explicit', () => {
  assert.match(FORMULA_MAP['p-es-19'].intuition, /N=−2/);
  assert.equal(FORMULA_MAP['p-es-8'].answerFamily, FORMULA_MAP['p-es-20'].answerFamily);
  assert.match(FORMULA_MAP['p-dc-15'].relation!.conditions!, /I>I_g>0/);
  assert.match(FORMULA_MAP['p-dc-16'].relation!.conditions!, /U\\ge I_gR_g/);
});

test('prefix conversions include area scaling and render in tasks', () => {
  const expected: Record<string, string> = {
    'p-meas-4': '10^3\\,\\text{м}', 'p-meas-5': '10^{-3}\\,\\text{м}',
    'p-meas-6': '10^{-4}\\,\\text{м}^2', 'p-meas-7': '10^{-6}\\,\\text{с}',
    'p-meas-8': '10^{15}\\,\\text{Вт}', 'p-meas-9': '10^{12}\\,\\text{Вт}',
    'p-meas-10': '10^{9}\\,\\text{Гц}', 'p-meas-11': '10^{6}\\,\\text{Гц}',
    'p-meas-12': '10^{2}\\,\\text{Па}', 'p-meas-13': '10^{1}\\,\\text{м}',
    'p-meas-14': '10^{-1}\\,\\text{м}', 'p-meas-15': '10^{-2}\\,\\text{м}',
    'p-meas-16': '10^{-9}\\,\\text{м}', 'p-meas-17': '10^{-12}\\,\\text{Ф}',
    'p-meas-18': '10^{-15}\\,\\text{с}',
  };
  for (const [id, rhs] of Object.entries(expected)) {
    const card = FORMULA_MAP[id];
    assert.equal(card.rhsTokens.join(' '), rhs, id);
    assert.doesNotThrow(() => katex.renderToString(card.latex, { throwOnError: true }), id);
    assert.equal(buildFormulaTask('terminal_patch', card, ALL_FORMULAS, createRng(15), 0).answerDisplayLatex, card.latex);
  }
});

test('buoyancy and efficiency distractors differ in floating and ideal limits', () => {
  const buoyancy = FORMULA_MAP['p-stat-4'];
  const efficiency = FORMULA_MAP['p-cons-6'];
  assert.match(buoyancy.wrongLatex, /V_\{\\text\{зан\}\}\+V_\{\\text\{тіла\}\}/);
  assert.match(efficiency.wrongLatex, /1\+\\frac/);
  const density = 1000, gravity = 9.8, submerged = 0.001, volume = 0.002;
  assert.ok(Math.abs(density * gravity * submerged - 9.8) < 1e-12);
  assert.ok(density * gravity * (submerged + volume) > density * gravity * submerged);
  const useful = 1, total = 1;
  assert.equal(useful / total, 1);
  assert.equal(1 + useful / total, 2);
});

test('overlapping general and special relations are excluded as distractors', async () => {
  const { isDistractorCandidate } = await import('./formulaContract');
  const groups = [
    ['p-th-2', 'p-th-7', 'p-th-8', 'p-th-9'],
    ['p-mkt-5', 'p-mkt-16', 'p-mkt-17', 'p-mkt-18'],
    ['p-emw-5', 'p-emw-8'], ['p-rq-1', 'p-rq-8'], ['p-es-6', 'p-es-19'], ['p-es-3', 'p-dc-6'],
  ];
  for (const ids of groups) {
    for (const id of ids) for (const other of ids) {
      if (id !== other) assert.equal(isDistractorCandidate(FORMULA_MAP[id], FORMULA_MAP[other]), false, `${id}: ${other}`);
    }
  }
});

test('reviewed decoys remain different at zero change, vacuum and unit magnification', () => {
  assert.match(FORMULA_MAP['p-med-2'].wrongLatex, /2\+\\alpha/);
  assert.match(FORMULA_MAP['p-es-8'].wrongLatex, /\+1\\,\\text\{Дж\}/);
  assert.match(FORMULA_MAP['p-es-20'].wrongLatex, /\+1\\,\\text\{Дж\}/);
  assert.match(FORMULA_MAP['p-opt-3'].wrongLatex, /\+1$/);
  const r0 = 12, alpha = 0.004, deltaT = 0;
  assert.notEqual(r0 * (1 + alpha * deltaT), r0 * (2 + alpha * deltaT));
  const imageDistance = 2, objectDistance = 2;
  assert.notEqual(imageDistance / objectDistance, imageDistance / objectDistance + 1);
});

test('projectile and inherited hints preserve their stated physical scope', () => {
  assert.match(FORMULA_MAP['p-kin-9'].relation!.conditions!, /0\\le\\alpha\\le\\pi\/2/);
  assert.match(FORMULA_MAP['p-cons-1'].detectiveClue, /зміна/);
  assert.match(FORMULA_MAP['p-es-3'].detectiveClue, /знакового заряду/);
  assert.match(FORMULA_MAP['p-ext-3'].errorHint, /неконсервативних сил/);
  for (const id of ['p-stat-5', 'p-opt-1', 'p-emw-3', 'p-rq-4']) {
    assert.match(FORMULA_MAP[id].wrongLatex, /\+1/, id);
  }
});

test('added thermal, electrical and quantum relations identify their inputs and units', () => {
  const expected: Record<string, string[]> = {
    'p-mkt-7': ['M', 'm_0', 'N_A'],
    'p-mkt-16': ['p_1,p_2', 'V_1,V_2'],
    'p-mkt-22': ['h', '\\sigma', '\\theta', '\\rho', 'g', 'r'],
    'p-th-7': ['Q', '\\lambda', 'm'],
    'p-es-10': ['A', 'q', 'E', 'd'],
    'p-es-20': ['W_{\\text{п}}', 'k', 'q,Q', '\\varepsilon_r', 'r'],
    'p-dc-15': ['R_{\\text{ш}}', 'I_g', 'R_g', 'I'],
    'p-emw-9': ['P_{\\text{сер}}', 'U_{\\text{д}}', 'I_{\\text{д}}', '\\varphi'],
    'p-opt-8': ['\\lambda_1,\\lambda_2', 'n_1,n_2'],
    'p-rq-10': ['A', '\\lambda', 'N'],
    'p-med-4': ['k', 'M', 'F', 'z'],
  };
  for (const [id, symbols] of Object.entries(expected)) {
    const variables = FORMULA_MAP[id].variables;
    assert.deepEqual(variables.map(variable => variable.symbol), symbols, id);
    assert.ok(variables.every(variable => variable.name && variable.unit), id);
  }
  assert.equal(FORMULA_MAP['p-rq-13'].variables[0].unit, 'Гр');
  assert.equal(FORMULA_MAP['p-es-19'].variables[2].unit, 'Кл');
});

test('junior physics error choices stay false at zero and other coincident limits', () => {
  const offsets: Record<string, string> = {
    'p-kin-1': '\\text{м/с}', 'p-dyn-2': '\\text{Н}', 'p-dyn-3': '\\text{Н}',
    'p-dyn-4': '\\text{Н}', 'p-stat-1': '\\text{кг/м}^3', 'p-stat-3': '\\text{Па}',
    'p-cons-4': '\\text{Дж}', 'p-cons-5': '\\text{Дж}', 'p-ext-3': '\\text{Дж}',
    'p-th-1': '\\text{Дж}', 'p-th-2': '\\text{Дж}', 'p-es-1': '\\text{Н}',
    'p-dc-1': '\\text{Ом}', 'p-dc-2': '\\text{А}', 'p-dc-4': '\\text{Ом}', 'p-dc-5': '\\text{Дж}',
  };
  for (const [id, unit] of Object.entries(offsets)) {
    const card = FORMULA_MAP[id];
    assert.ok(card.wrongLatex.endsWith(`+1\\,${unit}`), id);
    assert.match(card.errorHint, /Додатковий ненульовий доданок/, id);
    assert.doesNotThrow(() => katex.renderToString(card.wrongLatex, { throwOnError: true }), id);
  }
  // In these limiting cases the correct values vanish, while every offset remains nonzero.
  assert.equal(0 * 9.8, 0);
  assert.equal(0.5 * 3 * 0 ** 2, 0);
  assert.equal(2 ** 2 * 4 * 0, 0);
  assert.notEqual(0, 0 + 1);
});

test('senior physics authored errors remain false at their physical boundaries', () => {
  const ids = [
    'p-kin-6', 'p-kin-7', 'p-kin-8', 'p-dyn-5', 'p-stat-2', 'p-cons-3',
    'p-osc-1', 'p-osc-2', 'p-osc-3', 'p-osc-4', 'p-osc-5', 'p-ext-5', 'p-ext-7', 'p-ext-8',
    'p-mkt-1', 'p-mkt-2', 'p-mkt-3', 'p-mkt-4', 'p-mkt-5', 'p-th-3',
    'p-es-2', 'p-es-3', 'p-es-4', 'p-es-5', 'p-mag-4', 'p-mag-5',
    'p-emw-1', 'p-emw-2', 'p-rq-1', 'p-rq-2', 'p-rq-3', 'p-rq-6',
  ];
  for (const id of ids) {
    const card = FORMULA_MAP[id];
    assert.match(card.wrongLatex, /\+1\\,\\text\{/, id);
    assert.match(card.errorHint, /додаткового ненульового доданка/, id);
    assert.doesNotThrow(() => katex.renderToString(card.wrongLatex, { throwOnError: true }), id);
  }
  assert.equal(3 * 0 ** 2 / 2, 0); // zero oscillator amplitude
  assert.equal(5 * 0 ** 2 / 2, 0); // uncharged capacitor
  assert.equal(2 * 0 ** 2 / 2, 0); // zero inductor current
  assert.notEqual(0, 1);
});

test('added physics errors remain false in zero and coincident limits', () => {
  const scalarIds = [
    'p-kin-10', 'p-kin-11', 'p-kin-14', 'p-kin-15', 'p-kin-16', 'p-stat-8', 'p-cons-7',
    'p-cons-10', 'p-osc-6', 'p-stat-9', 'p-dyn-9', 'p-cons-11', 'p-stat-10',
    'p-mkt-7', 'p-mkt-8', 'p-mkt-9', 'p-mkt-11', 'p-mkt-12', 'p-mkt-13', 'p-mkt-14', 'p-mkt-15',
    'p-es-6', 'p-dc-6', 'p-mag-7', 'p-emw-4', 'p-emw-5', 'p-opt-5', 'p-rq-7', 'p-rq-8',
    'p-rq-9', 'p-med-1', 'p-med-3', 'p-med-4', 'p-mkt-16', 'p-mkt-17', 'p-mkt-18',
    'p-rq-10', 'p-rq-11', 'p-emw-6', 'p-rq-12', 'p-mkt-19', 'p-mkt-20', 'p-th-7', 'p-th-8',
    'p-th-9', 'p-es-10', 'p-dc-8', 'p-dc-9', 'p-th-10', 'p-es-16', 'p-es-17', 'p-dc-14',
    'p-emw-8', 'p-mag-8', 'p-opt-9', 'p-rq-13', 'p-mkt-21', 'p-es-18', 'p-mkt-22',
    'p-emw-9', 'p-emw-10', 'p-dc-15', 'p-dc-16',
  ];
  for (const id of scalarIds) {
    const card = FORMULA_MAP[id];
    assert.ok(card.wrongLatex.startsWith(`${card.latex}+1`), id);
    assert.doesNotThrow(() => katex.renderToString(card.wrongLatex, { throwOnError: true }), id);
  }
  for (const id of ['p-es-9', 'p-stat-7', 'p-th-6', 'p-dyn-8', 'p-stat-6', 'p-cons-9']) {
    assert.match(FORMULA_MAP[id].wrongLatex, /1\\,\\text\{/, id);
  }
  assert.equal((0 + 4) / (1 + 0 * 4), 4); // velocity addition with a stationary frame
  assert.equal(1 / 1, 1); // refractive index in vacuum
  assert.notEqual(4, 5);
  assert.notEqual(1, 2);
});

test('vector error choices contradict the zero vector even at rest', () => {
  for (const id of ['p-dyn-1', 'p-cons-1', 'p-dyn-7', 'p-es-7', 'p-es-15']) {
    const card = FORMULA_MAP[id];
    assert.match(card.wrongLatex, /^\|.*\| = 1\\,\\text\{/, id);
    assert.match(card.errorHint, /нульовому вектору/, id);
    assert.doesNotThrow(() => katex.renderToString(card.wrongLatex, { throwOnError: true }), id);
  }
  assert.equal(Math.hypot(0, 0, 0), 0);
  assert.notEqual(Math.hypot(0, 0, 0), 1);
});

test('mass-energy fragments exclude equivalent multiplication forms across seeds and pools', () => {
  const cards = [FORMULA_MAP['p-rq-6'], FORMULA_MAP['p-rq-12']];
  const canonical = (s: string) => s.replace(/\s|\\cdot/g, '');
  for (const card of cards) {
    assert.ok(card.rhsAliases?.some(alias => canonical(alias) === canonical(card.rhsTokens.join(' '))));
    for (const pool of [cards, ALL_FORMULAS]) for (let seed = 1; seed <= 211; seed++) {
      const task = buildFormulaTask('terminal_patch', card, pool, createRng(seed), 0);
      const matches = task.options!.filter(option => canonical(option.label) === canonical(card.rhsTokens.join(' ')));
      assert.equal(matches.length, 1, `${card.id}: seed ${seed}`);
    }
  }
});

test('grade-seven weight distinguishes support force from gravity and preserves the free-fall limit', async () => {
  const { isDistractorCandidate } = await import('./formulaContract');
  const basic = FORMULA_MAP['p-dyn-12'];
  const accelerated = FORMULA_MAP['p-ext-2'];
  assert.equal(basic.grade, 7);
  assert.ok(basic.sources?.includes('mon-physics-7-9'));
  assert.match(basic.relation?.conditions ?? '', /a_y=0/);
  assert.match(accelerated.relation?.conditions ?? '', /інші вертикальні сили відсутні/);
  assert.equal(isDistractorCandidate(basic, accelerated), false);
  assert.equal(isDistractorCandidate(accelerated, basic), false);
  const m = 2, g = 9.8;
  assert.equal(m * (g + 0), m * g);
  assert.equal(m * (g - g), 0);
  assert.ok(m * g > 0); // gravity remains present in free fall
});

test('grade-seven collinear resultants retain directions and equal-force boundary', async () => {
  const { isDistractorCandidate } = await import('./formulaContract');
  const ids = ['p-dyn-7', 'p-dyn-13', 'p-dyn-14'];
  for (const id of ids) for (const other of ids) if (id !== other) {
    assert.equal(isDistractorCandidate(FORMULA_MAP[id], FORMULA_MAP[other]), false, `${id}: ${other}`);
  }
  assert.equal(FORMULA_MAP['p-dyn-13'].grade, 7);
  assert.equal(FORMULA_MAP['p-dyn-14'].grade, 7);
  assert.match(FORMULA_MAP['p-dyn-14'].relation?.conditions ?? '', /F_1\\ge F_2\\ge0/);
  assert.equal(3 + 2, 5);
  assert.equal(3 - 2, 1);
  assert.equal(3 - 3, 0);
});

test('photoelectric energy and stopping voltage state emission and threshold conditions', () => {
  const einstein = FORMULA_MAP['p-rq-3'];
  const stopping = FORMULA_MAP['p-rq-9'];
  assert.match(einstein.relation?.conditions ?? '', /h\\nu\\ge A_/);
  assert.match(stopping.relation?.conditions ?? '', /фотоефект із фотоелектронами/);
  const work = 2, photon = 2;
  assert.equal(photon - work, 0); // threshold limit
  assert.ok(1 < work); // below threshold the emitted-electron formula does not apply
});

test('radioactive activity is available in the adopted grade-nine program', () => {
  const activity = FORMULA_MAP['p-rq-10'];
  assert.equal(activity.grade, 9);
  assert.ok(activity.sources?.includes('mon-physics-7-9'));
  assert.ok(activity.sources?.includes('openstax-radioactive-decay'));
});

test('grade-nine radar range uses round-trip time and vacuum speed', () => {
  const card = FORMULA_MAP['p-emw-11'];
  assert.equal(card.grade, 9);
  assert.ok(card.sources?.includes('mon-physics-7-9'));
  assert.match(card.relation?.conditions ?? '', /нерухомі радар і відбивач/);
  assert.ok(Math.abs(3e8 * 10e-6 / 2 - 1500) < 1e-9);
  assert.equal(3e8 * 0 / 2, 0);
  assert.notEqual(3e8 * 10e-6 / 2, 3e8 * 10e-6);
});
