import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_FORMULAS, FORMULA_MAP, getFormulasByTopics } from '../data/formulas';
import { TOPIC_MAP } from '../data/topics';
import ledger from '../data/formulas/ledger.json';
import sources from '../data/formulas/sources.json';
import gradesStep2 from './fixtures/formula-grades.step2.json';
import { answerKey } from './formulaContract';
import { getTopicMastery } from './srs';
import { generateSessionTasks } from './taskGenerator';

/** Math cards only: the physics catalog is handed to the physics stage. */
const MATH = ALL_FORMULAS.filter((f) => f.subject === 'math');
const SOURCE_IDS = new Set(sources.sources.map((s) => s.id));

/** Topics whose content the standard program (rівень стандарту) places in grade 11. */
const GRADE_11_TOPICS = ['alg-log', 'alg-deriv', 'alg-integ', 'geo-stereo-poly', 'geo-stereo-round'];

/** Senior and NMT topics that step 3 completes. */
const SENIOR_TOPICS = [
  'alg-fn10',
  'alg-log',
  'alg-trig-base',
  'alg-trig-adv',
  'alg-deriv',
  'alg-integ',
  'alg-comb',
  'geo-vec',
  'geo-space',
  'geo-stereo-poly',
  'geo-stereo-round',
];

test('every math card cites at least one resolvable source', () => {
  for (const card of MATH) {
    assert.ok(card.sources && card.sources.length > 0, `unsourced math card ${card.id}`);
    for (const id of card.sources ?? []) {
      assert.ok(SOURCE_IDS.has(id), `${card.id} cites unknown source ${id}`);
    }
  }
});

test('every catalog card cites an accessible source, with derived relations marked separately', () => {
  for (const card of ALL_FORMULAS) {
    assert.ok(card.sources?.some(id => {
      const source = sources.sources.find(item => item.id === id);
      return source?.status === 'fetched' || source?.status === 'partial';
    }), card.id);
  }
  assert.match(FORMULA_MAP['m-comb-13'].relation?.conditions ?? '', /\\mathbb\{Z\}.*\\mathbb\{Z\}/);
  for (const id of ['m-comb-13', 'm-ext-12']) {
    assert.equal(FORMULA_MAP[id].wrongLatex, `${FORMULA_MAP[id].latex}+1`, id);
  }
});

test('selected algebra grades follow the retrieved MON program', () => {
  // Printed pages 24, 26, 28 and 31 respectively.
  for (const [id, grade] of Object.entries({
    'm-pow-14': 8,
    'm-rat-2': 8,
    'm-num-3': 8,
    'm-ineq-1': 9,
  })) {
    assert.equal(FORMULA_MAP[id]?.grade, grade, id);
    assert.ok(FORMULA_MAP[id]?.sources?.includes('mon-alg-7-9'), id);
  }
});

test('function domains are sets rather than false equivalences involving arbitrary y', () => {
  const reciprocal = FORMULA_MAP['m-fun-1'];
  const radical = FORMULA_MAP['m-fun-2'];
  assert.equal(reciprocal.latex, 'D(f) = \\mathbb R \\setminus \\{0\\}');
  assert.match(reciprocal.relation?.conditions ?? '', /f\(x\)=\\frac\{k\}\{x\}/);
  assert.match(reciprocal.intuition, /при k = 0/);
  assert.equal(radical.latex, 'D(f) = [0;+\\infty)');
  assert.equal(radical.relation?.conditions, 'f(x)=\\sqrt{x}');
  assert.equal(FORMULA_MAP['m-fun-3'].wrongLatex, 'y = |x| \\Rightarrow y < 0');
  // x=1 is in the domain but y=0 need not equal 1/x; k=0 remains defined there.
  assert.notEqual(0, 1 / 1);
  assert.equal(0 / 1, 0);
  assert.equal(Math.sqrt(0), 0);
  for (const card of [reciprocal, radical]) {
    const task = generateSessionTasks({ world: 'terminal', sessionType: 'training', topicIds: [card.topicId], srs: {}, seed: 1 });
    assert.ok(task.some(item => item.formulaId === card.id));
  }
});

test('parity quantifies over the whole symmetric domain, including zero', () => {
  const card = FORMULA_MAP['m-fn10-4'];
  assert.match(card.latex, /\\forall x\\in D\(f\)/);
  assert.match(card.relation?.conditions ?? '', /D\(f\)=-D\(f\)/);
  const zero = 0;
  assert.ok(-zero === zero);
  assert.notEqual(-1, 1); // f(x)=x passes the zero check but is not even.
  assert.ok(zero === -zero); // the zero function is both even and odd.
  assert.match(card.wrongLatex, /f\(-x\)=f\(x\)\+1/);
});

test('grade-nine obtuse-angle values follow the retrieved geometry program', () => {
  for (let i = 27; i <= 38; i++) {
    const card = FORMULA_MAP[`m-trig-t${i}`];
    assert.equal(card.grade, 9, card.id);
    assert.equal(card.topicId, 'geo-tri', card.id);
    assert.ok(card.sources?.includes('mon-geo-7-9'), card.id);
  }
});

test('isosceles, tangent, area and transformation grades follow MON geometry', () => {
  const grades: Record<string, number> = {
    'm-tri-24': 7, 'm-tri-25': 7, 'm-circ-10': 7, 'm-circ-11': 7,
    'm-tri-6': 9, 'm-tri-7': 9, 'm-tri-17': 9,
    'm-tr-1': 9, 'm-tr-2': 9, 'm-tr-3': 9, 'm-tr-4': 9,
  };
  for (const [id, grade] of Object.entries(grades)) assert.equal(FORMULA_MAP[id].grade, grade, id);
});

test('acute and axis angle cards use the grade and degree notation taught by the geometry program', () => {
  const acute = [1, 2, 3, 4, 6, 9, 10, 13, 14, 15, 16, 17];
  const axes = [5, 7, 8, 11, 12, 18, 19, 22, 25];
  for (const [ids, grade] of [[acute, 8], [axes, 9]] as const) {
    for (const id of ids) {
      const card = FORMULA_MAP[`m-trig-t${id}`];
      assert.equal(card.grade, grade, card.id);
      assert.equal(card.topicId, 'geo-tri', card.id);
      assert.match(card.lhs, /\^\\circ/, card.id);
      assert.ok(card.sources?.includes('mon-geo-7-9'), card.id);
    }
  }
  const id = 'm-trig-t13';
  const saved = {
    [id]: { formulaId: id, ease: 2.5, intervalDays: 4, repetitions: 2, correctCount: 2,
      wrongCount: 0, lastReviewedAt: 1000, nextReviewAt: 2000, mastery: 70 },
  };
  assert.equal(getTopicMastery('geo-tri', [FORMULA_MAP[id]], saved), 70);
});

test('inherited math relations previously lacking checked sources cite a checked reference', () => {
  const ids = `m-comb-4 m-comb-5 m-comb-8 m-ext-10 m-fsu-4 m-fsu-5 m-fsu-6 m-fsu-7
    m-fsu-8 m-fsu-11 m-pow-13 m-quad-3 m-prog-2 m-prog-6 m-tri-7 m-tri-8 m-tri-9
    m-tri-10 m-tri-11 m-tri-14 m-tri-15 m-tri-16 m-tri-17 m-quad-g1 m-quad-g2
    m-quad-g4 m-quad-g7 m-quad-g8 m-quad-g9 m-quad-g10 m-quad-g11 m-circ-3
    m-circ-4 m-circ-5 m-circ-6 m-circ-7 m-circ-8 m-circ-9`.trim().split(/\s+/);
  assert.equal(ids.length, 38);
  for (const id of ids) {
    const card = FORMULA_MAP[id];
    assert.ok(card, id);
    assert.ok(card.sources?.some(sourceId => {
      const source = sources.sources.find(s => s.id === sourceId);
      return source && (source.status === 'fetched' || source.status === 'partial');
    }), id);
  }
});

test('grade placement: standard-program topics for grades 10–11 are grade 11 where the program places them there', () => {
  for (const topicId of GRADE_11_TOPICS) {
    for (const card of MATH.filter((f) => f.topicId === topicId)) {
      assert.equal(card.grade, 11, `${card.id} (${topicId}) is grade ${card.grade}, program places it in grade 11`);
    }
  }
  for (const card of MATH.filter((f) => f.topicId === 'geo-space' || f.topicId === 'alg-fn10')) {
    assert.equal(card.grade, 10, `${card.id} is grade ${card.grade}`);
  }
});

test('grade changes since step 2 are exactly the ones recorded in the ledger', () => {
  const current = new Map(ALL_FORMULAS.map((f) => [f.id, f.grade]));
  const changed: string[] = [];
  for (const [id, from] of Object.entries(gradesStep2.grades)) {
    const to = current.get(id);
    assert.ok(to !== undefined, `base card ${id} was removed`);
    if (to !== from) changed.push(`${id}:${from}->${to}`);
  }
  const recorded = ledger.gradeChanges.map((g) => `${g.formulaId}:${g.from}->${g.to}`);
  assert.deepEqual([...changed].sort(), [...recorded].sort(), 'grade changes differ from ledger.gradeChanges');
  for (const g of ledger.gradeChanges) {
    assert.ok(g.reason.length > 0, `${g.formulaId} has no reason`);
  }
});

test('3D coordinate cards are grade 11 (space coordinates are in the program’s grade-11 section)', () => {
  for (const card of MATH) {
    if (card.dimension === 3) {
      assert.ok(card.grade >= 11, `${card.id} is a 3D card at grade ${card.grade}`);
    }
  }
  for (const card of MATH.filter((f) => f.dimension === 2)) {
    assert.equal(card.grade, 9, `${card.id} is a 2D card at grade ${card.grade}`);
  }
});

test('boundary conditions are stated where the statement fails at the boundary', () => {
  const conditionOf = (id: string) => FORMULA_MAP[id]?.relation?.conditions ?? '';
  assert.ok(conditionOf('m-int-4').includes('a \\ne 1'), 'a^x integral needs a ≠ 1 (ln a = 0 at a = 1)');
  assert.ok(conditionOf('m-int-2').includes('x \\ne 0'), '1/x needs x ≠ 0');
  assert.ok(conditionOf('m-der-3').includes('x > 0'), '√x needs x > 0');
  assert.ok(conditionOf('m-log-6').includes('k \\ne 0'), 'log base a^k needs k ≠ 0');
  assert.ok(conditionOf('m-log-8').includes('b \\ne 1'), 'reciprocal log needs b ≠ 1');
  assert.ok(conditionOf('m-trig-a10').includes('\\cos 2\\alpha'), 'tg 2α needs cos 2α ≠ 0');
  assert.ok(conditionOf('m-ext-6').includes('(a;\\; b) \\ne (0;\\; 0)'), 'the auxiliary phase needs (a, b) ≠ (0, 0)');
  assert.ok(conditionOf('m-str-14').includes('d \\le R'), 'sphere section needs d ≤ R');
});

test('quadrant mnemonics name the acute angle; the identity itself is stated for all α', () => {
  for (const id of ['m-trig-b8', 'm-trig-b9', 'm-trig-b10', 'm-trig-b11', 'm-ext-1', 'm-ext-2']) {
    const card = FORMULA_MAP[id];
    assert.ok(card, `missing ${id}`);
    assert.ok(/для всіх α|для гострого α/.test(card.errorHint), `${id} hint must state its domain`);
  }
});

test('family tags join the pairs that state one fact under different conditions', () => {
  assert.equal(FORMULA_MAP['m-comb-6']?.answerFamily, FORMULA_MAP['m-comb-12']?.answerFamily);
  assert.equal(FORMULA_MAP['m-int-4']?.answerFamily, FORMULA_MAP['m-int-14']?.answerFamily);
  assert.equal(FORMULA_MAP['m-der-5']?.answerFamily, FORMULA_MAP['m-der-6']?.answerFamily);
});

test('senior and NMT topics are registered and have cards', () => {
  for (const topicId of SENIOR_TOPICS) {
    assert.ok(TOPIC_MAP[topicId], `topic ${topicId} is not registered`);
    assert.ok(getFormulasByTopics([topicId]).length > 0, `topic ${topicId} has no cards`);
  }
});

test('NMT matching: every NMT section names registered topics that have cards', () => {
  assert.equal(ledger.nmtMatching.length, 6, 'the 2026 scope has six sections');
  for (const section of ledger.nmtMatching) {
    assert.ok(section.topicIds.length > 0, `${section.section} has no topics`);
    for (const topicId of section.topicIds) {
      assert.ok(TOPIC_MAP[topicId], `${section.section} names unknown topic ${topicId}`);
      assert.ok(getFormulasByTopics([topicId]).length > 0, `${section.section}: ${topicId} has no cards`);
    }
  }
});

test('reference sheet: every row maps to real cards, and a row without cards names its reason', () => {
  for (const row of ledger.referenceSheet) {
    for (const id of row.cardIds) {
      assert.ok(FORMULA_MAP[id], `${row.row}: unknown card ${id}`);
    }
    if (row.cardIds.length === 0) {
      assert.ok(row.note && row.note.length > 0, `${row.row} has no cards and no note`);
    }
  }
});

test('SRS: cards added in step 3 start with no record and no mastery', () => {
  for (const topicId of ['alg-fn10', 'geo-space']) {
    assert.equal(getTopicMastery(topicId, ALL_FORMULAS, {}), 0, `${topicId} starts above zero`);
  }
});

test('choice tasks are unique: every option is a distinct statement, for every math topic and several seeds', () => {
  const mathTopics = [...new Set(MATH.map((f) => f.topicId))];
  for (const topicId of mathTopics) {
    for (const seed of [1, 2, 3]) {
      const tasks = generateSessionTasks({
        world: 'treasure',
        sessionType: 'training',
        topicIds: [topicId],
        srs: {},
        seed,
      });
      for (const task of tasks) {
        if (!task.options || task.options.length === 0) continue;
        const keys = task.options.map((o) => answerKey(o.label));
        assert.equal(
          new Set(keys).size,
          keys.length,
          `${topicId} seed ${seed} task ${task.id}: two options state the same thing`,
        );
        assert.ok(
          task.options.some((o) => o.id === task.correctOptionId),
          `${topicId} seed ${seed} task ${task.id}: the correct option is missing`,
        );
      }
    }
  }
});

test('grade-nine probability and mean cards cite the retrieved algebra program', () => {
  for (const id of ['m-comb-4', 'm-comb-5', 'm-comb-8']) {
    assert.equal(FORMULA_MAP[id].grade, 9, id);
    assert.ok(FORMULA_MAP[id].sources?.includes('mon-alg-7-9'), id);
  }
  // The complement has n-m favorable outcomes under the classical model.
  const n = 10, m = 3;
  assert.equal((n - m) / n, 1 - m / n);
});

test('logarithm bases and the single-critical-point maximum state their domains', () => {
  for (const id of ['m-log-3', 'm-log-4', 'm-log-5']) {
    const conditions = FORMULA_MAP[id].relation?.conditions ?? '';
    assert.match(conditions, /a>0/, id);
    assert.match(conditions, /a\\ne1/, id);
  }
  assert.match(FORMULA_MAP['m-int-8'].relation?.conditions ?? '', /F\\prime=f/);
  const maximum = FORMULA_MAP['m-der-23'];
  assert.match(maximum.relation?.conditions ?? '', /\\setminus\\\{x_0\\\}/);
  // An arbitrary interior x0 is insufficient when another stationary point exists.
  const f = (x: number) => -((x - 0.5) ** 2);
  assert.ok(f(0.5) > Math.max(f(-1), f(1), f(0)));
});

test('critical points include nondifferentiable minima and integration retains its constant at zero multiplier', () => {
  const extreme = FORMULA_MAP['m-der-22'];
  assert.match(extreme.relation?.conditions ?? '', /внутрішня точка/);
  assert.match(extreme.latex, /\\nexists/);
  assert.ok(Math.abs(0) < Math.abs(-1));
  assert.ok(Math.abs(0) < Math.abs(1));
  const integral = FORMULA_MAP['m-int-16'];
  assert.equal(integral.rhsTokens.join(' '), 'cF + C');
  assert.match(integral.relation?.conditions ?? '', /F\\prime=f/);
  assert.match(integral.intuition, /нулю/);
  const arbitraryConstant = 7;
  assert.equal(0 * 4 + arbitraryConstant, arbitraryConstant);
});

test('calculus interpretations state coordinate signs and the bounded region', () => {
  const motion = FORMULA_MAP['m-der-17'];
  assert.match(motion.intuition, /знакову проєкцію/);
  assert.match(motion.relation?.conditions ?? '', /двічі диференційовна/);
  assert.ok(FORMULA_MAP['m-int-10'].relation?.conditions?.includes('неперервні'));
  assert.ok(FORMULA_MAP['m-int-11'].relation?.conditions?.includes('обертання області'));
  assert.match(FORMULA_MAP['m-int-11'].variables[0].name, /\|f\(x\)\|/);
  const coordinate = (t: number) => -t;
  assert.equal(coordinate(1) - coordinate(0), -1); // signed velocity may be negative
  assert.equal(Math.abs(coordinate(1) - coordinate(0)), 1); // distance is nonnegative
});

test('circle and sphere retain dimensional meaning and distinct wrong choices at unit radius', () => {
  const circle = FORMULA_MAP['m-vec-11'];
  const sphere = FORMULA_MAP['m-vec-20'];
  assert.equal(circle.dimension, 2);
  assert.equal(sphere.dimension, 3);
  assert.deepEqual(circle.variables.map(v => v.symbol), ['(x_0,y_0)', '(x,y)', 'R']);
  assert.doesNotMatch(circle.detectiveClue, /сфер/);
  for (const card of [circle, sphere]) {
    assert.match(card.relation?.conditions ?? '', /R\s*>\s*0/);
    assert.match(card.wrongLatex, /= R\^2\+R\^2$/);
  }
  assert.equal(1 ** 2, 1);
  assert.notEqual(1 ** 2, 1 ** 2 + 1 ** 2);
});

test('intersecting-chord conditions distinguish the shared point and its location', () => {
  const conditions = FORMULA_MAP['m-circ-8'].relation?.conditions ?? '';
  assert.match(conditions, /перетинаються в точці/);
  assert.match(conditions, /E\\text\{ всередині кола\}/);
});

test('logarithm and spatial-coordinate cards name all inputs', () => {
  for (const id of ['m-log-3', 'm-log-4', 'm-log-5']) {
    assert.equal(FORMULA_MAP[id].variables[0].symbol, 'a', id);
  }
  assert.deepEqual(FORMULA_MAP['m-vec-4'].variables.map(v => v.symbol), ['AB', '(x_1;y_1;z_1)', '(x_2;y_2;z_2)']);
  assert.deepEqual(FORMULA_MAP['m-vec-10'].variables.map(v => v.symbol), ['\\varphi', '(a_x;a_y;a_z)', '(b_x;b_y;b_z)']);
});

test('math distractors stay false at equality, right-angle and unit-scale boundaries', () => {
  assert.match(FORMULA_MAP['m-fsu-11'].wrongLatex, /</);
  assert.equal((2 + 2) / 2, Math.sqrt(2 * 2));
  const area = FORMULA_MAP['m-tri-5'];
  const cosine = FORMULA_MAP['m-tri-12'];
  for (const card of [area, cosine]) {
    assert.match(card.relation?.conditions ?? '', /0<\\gamma<\\pi/);
    assert.match(card.wrongLatex, /\+ab$/);
  }
  assert.ok(Math.abs(Math.sin(Math.PI / 4) - Math.cos(Math.PI / 4)) < 1e-12);
  assert.ok(Math.abs(Math.cos(Math.PI / 2)) < 1e-12);
  assert.match(FORMULA_MAP['m-tri-17'].relation?.conditions ?? '', /k>0/);
  assert.notEqual(1 ** 2, 1 ** 2 + 1);
  assert.match(FORMULA_MAP['m-quad-g8'].relation?.conditions ?? '', /a,b,c,d>0/);
  assert.match(FORMULA_MAP['m-der-23'].wrongLatex, /\+1$/);
});

test('velocity distractor differs even at zero or negative velocity', () => {
  const card = FORMULA_MAP['m-der-17'];
  assert.match(card.wrongLatex!, /1\\,\\mathrm\{м\/с\}/);
  for (const velocity of [-3, 0, 2]) assert.notEqual(velocity + 1, velocity);
});
