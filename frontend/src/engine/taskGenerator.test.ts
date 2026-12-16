import test from 'node:test';
import assert from 'node:assert/strict';

import type { FormulaItem, GameTask } from '../types/curriculum';
import { ALL_FORMULAS, FORMULA_MAP, getFormulasByTopics } from '../data/formulas';
import { createRng } from './prng';
import { splitConditionLatex } from './conditionLatex';
import { answerKey, premiseLatex, resolveRelation } from './formulaContract';
import {
  buildFormulaTask,
  generateSessionTasks,
  pickDistractorLabels,
  type FormulaMode,
} from './taskGenerator';

const WORLDS = ['sapper', 'terminal', 'treasure', 'tower', 'bureau', 'alchemist'] as const;
const SESSION_TYPES = ['training', 'timed', 'survival', 'team'] as const;
const PHYSICS_SCOPE = ['phy-kin', 'phy-dyn', 'phy-cons'];
const DISPLACEMENT_FAMILY = 'kin.displacement.const_accel';
const SEED_SWEEP = 211;

function underlyingStatement(label: string): string {
  const prefix = '\\begin{gathered}';
  return label.startsWith(prefix) ? label.slice(prefix.length).split('\\\\')[0].trim() : label;
}

test('audited numeric aliases are rejected as fragment distractors', () => {
  for (let i = 1; i <= 26; i++) {
    const target = FORMULA_MAP[`m-trig-t${i}`];
    for (const [index, alias] of (target.rhsAliases ?? []).entries()) {
      const candidate: FormulaItem = {
        ...target, id: `test-alias-${i}-${index}`, lhs: 'z', latex: `z = ${alias}`,
        rhsTokens: [alias], rhsAliases: undefined,
      };
      const picked = pickDistractorLabels(target, [candidate], createRng(42), 1, 'rhs', false, [candidate]);
      assert.deepEqual(picked, [], `${target.id}: ${alias}`);
    }
  }
  const target = FORMULA_MAP['m-trig-t13'];
  const equivalent = '\\frac{1}{\\sqrt{3}}';
  const candidate: FormulaItem = {
    ...target, id: 'test-alias-control', lhs: 'z', latex: `z = ${equivalent}`,
    rhsTokens: [equivalent], rhsAliases: undefined,
  };
  assert.deepEqual(
    pickDistractorLabels({ ...target, rhsAliases: undefined }, [candidate], createRng(42), 1, 'rhs', false, [candidate]),
    [equivalent],
  );
  assert.ok(Math.abs(Math.sqrt(3) / 3 - 1 / Math.sqrt(3)) < 1e-12);
});

test('find-error alternatives carry their own conditions, separate from the target condition', () => {
  const target = formula('p-kin-3');
  const candidates = [formula('p-mkt-5'), formula('p-mag-3')];
  const labels = pickDistractorLabels(target, candidates, createRng(12), 2, 'latex', false, candidates, true);
  for (const candidate of candidates) {
    const label = labels.find(value => value.includes(candidate.latex));
    assert.ok(label, candidate.id);
    for (const clause of splitConditionLatex(candidate.relation!.conditions!)) {
      assert.ok(label.includes(clause), candidate.id);
    }
  }
  const task = buildFormulaTask('find_error', target, ALL_FORMULAS, createRng(12), 0);
  assert.equal(task.conditionLatex, target.relation?.conditions);
  assert.match(task.questionText, /інші записи мають власні умови/);
  assert.equal(task.options?.find(option => option.id === 'err')?.label, target.wrongLatex);
});

function formula(id: string): FormulaItem {
  const f = FORMULA_MAP[id];
  assert.ok(f, `missing card ${id}`);
  return f;
}

function make(mode: FormulaMode, id: string, seed: number, pool: FormulaItem[] = ALL_FORMULAS): GameTask {
  return buildFormulaTask(mode, formula(id), pool, createRng(seed), 0);
}

function optionLabels(task: GameTask): string[] {
  return (task.options ?? []).map((o) => o.label);
}

/** Coordinate count of a `;`-separated list (ignores the `\;` spacing command). */
function coordinateCount(token: string): number {
  return token.split(/(?<!\\);/).length;
}

/** Text keys under which a card's statement and its result appear as option labels. */
function keysOf(card: FormulaItem): string[] {
  return [answerKey(card.latex), answerKey(card.rhsTokens.join(' '))];
}

const FAMILY_KEYS = new Set(
  ALL_FORMULAS.filter((f) => f.answerFamily === DISPLACEMENT_FAMILY).flatMap(keysOf),
);

// ---- The eight listed relation and dimension cases, on base data ---------------------------

test('m-fsu-9 shows the proportion as an equivalence (⇔) with b, d ≠ 0, never an inserted equals sign', () => {
  const assemble = make('assemble', 'm-fsu-9', 1);
  assert.equal(assemble.lhsLatex, '\\frac{a}{b} = \\frac{c}{d} \\iff');
  assert.equal(assemble.conditionLatex, 'b \\ne 0,\\; d \\ne 0');
  assert.deepEqual(assemble.correctSequence, ['ad', '=', 'bc']);

  const terminal = make('terminal_patch', 'm-fsu-9', 1);
  assert.equal(terminal.lhsLatex, '\\frac{a}{b} = \\frac{c}{d} \\iff \\;\\text{[ ??? ]}');
  const correct = terminal.options!.find((o) => o.id === terminal.correctOptionId);
  assert.equal(correct?.label, 'ad = bc');
});

test('m-fsu-11 shows only ≥ between the premise and the result, with a, b ≥ 0', () => {
  const assemble = make('assemble', 'm-fsu-11', 1);
  assert.equal(assemble.lhsLatex, '\\frac{a + b}{2} \\ge');
  assert.deepEqual(assemble.correctSequence, ['\\sqrt{ab}']);
  assert.equal(assemble.conditionLatex, 'a \\ge 0,\\; b \\ge 0');
  assert.ok(!assemble.lhsLatex!.includes('='), 'no equals sign before the inequality');
});

test('m-trig-a23 states the premise, ⇒ x =, and the |a| ≤ 1 and k ∈ ℤ conditions', () => {
  const terminal = make('terminal_patch', 'm-trig-a23', 1);
  assert.equal(terminal.lhsLatex, '\\sin x = a \\Rightarrow x = \\;\\text{[ ??? ]}');
  const correct = terminal.options!.find((o) => o.id === terminal.correctOptionId);
  assert.equal(correct?.label, '(-1)^k \\arcsin a + \\pi k');
  assert.equal(terminal.conditionLatex, '|a| \\le 1,\\; k \\in \\mathbb{Z}');
});

test('m-trig-a24 keeps ± in the result and restricts |a| ≤ 1 for cos', () => {
  const assemble = make('assemble', 'm-trig-a24', 2);
  assert.equal(assemble.lhsLatex, '\\cos x = a \\Rightarrow x =');
  assert.deepEqual(assemble.correctSequence, ['\\pm \\arccos a', '+', '2\\pi k']);
  assert.equal(assemble.conditionLatex, '|a| \\le 1,\\; k \\in \\mathbb{Z}');
});

test('m-trig-a25 needs no restriction on a for tan, only k ∈ ℤ', () => {
  const assemble = make('assemble', 'm-trig-a25', 3);
  assert.equal(assemble.lhsLatex, '\\tan x = a \\Rightarrow x =');
  assert.equal(assemble.conditionLatex, 'k \\in \\mathbb{Z}');
  assert.ok(!assemble.conditionLatex!.includes('|a|'));
});

test('m-vec-5 is two-dimensional in every representation it generates', () => {
  const assemble = make('assemble', 'm-vec-5', 1);
  assert.deepEqual(assemble.correctSequence, ['(ka_x;\\; ka_y)']);
  assert.equal(coordinateCount(assemble.correctSequence![0]), 2);

  // The card's own correct and wrong statements must not gain a third coordinate.
  const sapper = make('sapper_wire', 'm-vec-5', 4);
  for (const id of ['correct', 'wrong-self']) {
    const label = sapper.options!.find((o) => o.id === id)!.label;
    assert.ok(!/_z\b/.test(label), `${id} option "${label}" must stay two-dimensional`);
  }
});

test('m-vec-6 states parallelism as ∃k with nonzero vectors and writes the dot-product decoy as a wrong criterion', () => {
  const terminal = make('terminal_patch', 'm-vec-6', 1);
  assert.equal(terminal.lhsLatex, '\\vec{a} \\parallel \\vec{b} \\iff \\;\\text{[ ??? ]}');
  const correct = terminal.options!.find((o) => o.id === terminal.correctOptionId);
  assert.equal(correct?.label, '\\exists k \\in \\mathbb{R}:\\; \\vec{a} = k\\vec{b}');
  assert.ok(!optionLabels(terminal).some((l) => l.includes('\\frac{a_x}{b_x}')), 'no zero-unsafe ratios');
  assert.equal(terminal.conditionLatex, '\\vec{a} \\ne \\vec{0},\\; \\vec{b} \\ne \\vec{0}');

  const sapper = make('sapper_wire', 'm-vec-6', 1);
  assert.ok(
    sapper.options!.some((o) => o.label === '\\vec{a} \\parallel \\vec{b} \\iff a_x b_x + a_y b_y + a_z b_z = 0'),
    'the decoy is an explicit wrong criterion',
  );
});

test('m-vec-9 uses ⇔ for nonzero vectors and keeps the dimension-3 dot product', () => {
  const assemble = make('assemble', 'm-vec-9', 1);
  assert.equal(assemble.lhsLatex, '\\vec{a} \\perp \\vec{b} \\iff');
  assert.equal(assemble.conditionLatex, '\\vec{a} \\ne \\vec{0},\\; \\vec{b} \\ne \\vec{0}');
  assert.deepEqual(assemble.correctSequence, ['a_x b_x + a_y b_y + a_z b_z', '=', '0']);
});

// ---- Relation and condition handling across the whole catalog ----------------------------

test('every card: the premise is the card’s own connector, never an inserted equals sign', () => {
  for (const f of ALL_FORMULAS) {
    const task = make('assemble', f.id, 7);
    assert.equal(task.lhsLatex, premiseLatex(f), `premise for ${f.id}`);
    assert.deepEqual(task.correctSequence, f.rhsTokens, `result for ${f.id}`);
    assert.equal(task.conditionLatex, resolveRelation(f).conditions, `conditions for ${f.id}`);
    assert.ok(
      !/=\s*\\(iff|ge|le|Rightarrow|perp|parallel)/.test(task.lhsLatex ?? ''),
      `no "= connector" pair for ${f.id}`,
    );
  }
});

test('a card with no connector gets no premise and no equals sign (the default path)', () => {
  const standalone = {
    ...formula('p-kin-1'),
    id: 'synthetic-standalone',
    latex: 'x \\le 3',
    lhs: 'x',
    rhsTokens: ['3'],
    relation: undefined,
  } as FormulaItem;
  const task = buildFormulaTask('assemble', standalone, ALL_FORMULAS, createRng(5), 0);
  assert.equal(task.lhsLatex, undefined);
  assert.deepEqual(task.correctSequence, ['3']);
});

test('prompts carry the card’s answer scope in every answer-selecting mode', () => {
  const p3 = formula('p-kin-3');
  const scope = p3.answerScope!;
  for (const mode of ['assemble', 'crucible', 'terminal_patch', 'sapper_wire', 'treasure_quiz', 'tower_quiz', 'bureau_evidence'] as const) {
    const task = make(mode, 'p-kin-3', 11);
    assert.ok(task.questionText.includes(scope), `${mode} question text lacks the time-domain scope`);
  }
});

// ---- p-kin-3: exactly one correct displacement option in every mode, every pool ----------

const MODES: FormulaMode[] = [
  'assemble',
  'crucible',
  'find_error',
  'terminal_patch',
  'sapper_wire',
  'treasure_quiz',
  'tower_quiz',
  'bureau_evidence',
  'alchemist_valve',
];

/**
 * `oracle` holds the text keys of every true displacement the test knows about. It defaults to the
 * catalog's answer family; a test that injects aliases passes its own set.
 */
function assertOneCorrectDisplacement(
  task: GameTask,
  mode: FormulaMode,
  oracle: ReadonlySet<string> = FAMILY_KEYS,
): void {
  if (mode === 'assemble' || mode === 'crucible') {
    assert.deepEqual(task.correctSequence, formula('p-kin-3').rhsTokens);
    return;
  }
  const options = task.options!;
  assert.ok(options.length >= 3, `${mode}: too few options (${options.length})`);
  assert.equal(new Set(options.map((o) => o.label)).size, options.length, `${mode}: duplicate labels`);

  if (mode === 'alchemist_valve') {
    // Text outcomes: exactly one option equals the correct outcome.
    const correctOutcome = formula('p-kin-3').proportionality!.correctOutcome;
    assert.equal(options.filter((o) => o.label === correctOutcome).length, 1, 'valve: one correct outcome');
    return;
  }

  if (mode === 'find_error') {
    const wrong = options.find((o) => o.id === 'err');
    assert.equal(wrong?.label, formula('p-kin-3').wrongLatex);
    assert.ok(!oracle.has(answerKey(wrong!.label)), 'the wrong option must not be a true displacement');
    const decoys = options.filter((o) => o.id !== 'err' && o.id !== 'ok1');
    assert.ok(
      decoys.every((o) => !oracle.has(answerKey(underlyingStatement(o.label)))),
      'find-error decoys are never displacement aliases',
    );
    return;
  }

  const correct = options.find((o) => o.id === task.correctOptionId);
  assert.ok(correct, `${mode}: no marked correct option`);
  const semanticallyCorrect = options.filter((o) => oracle.has(answerKey(o.label)));
  assert.deepEqual(
    semanticallyCorrect.map((o) => o.id),
    [correct.id],
    `${mode}: exactly one option may be a correct displacement`,
  );
}

test('p-kin-3 has exactly one correct displacement in every mode across 211 seeds and three pools', () => {
  const pools: Array<[string, FormulaItem[]]> = [
    ['scoped phy-kin+dyn+cons', getFormulasByTopics(PHYSICS_SCOPE)],
    ['sparse phy-kin', getFormulasByTopics(['phy-kin'])],
    ['global fallback', ALL_FORMULAS],
  ];
  const p3 = formula('p-kin-3');

  for (const [poolName, pool] of pools) {
    for (let seed = 1; seed <= SEED_SWEEP; seed++) {
      for (const mode of MODES) {
        if (mode === 'alchemist_valve' && !p3.proportionality) continue;
        const task = buildFormulaTask(mode, p3, pool, createRng(seed), seed % 40);
        assertOneCorrectDisplacement(task, mode);
        if (mode !== 'assemble' && mode !== 'crucible' && mode !== 'alchemist_valve') {
          assert.equal(task.conditionLatex, p3.relation!.conditions, `${poolName} seed ${seed} ${mode}`);
        }
      }
    }
  }
});

test('p-kin-3 targets in generated sessions keep exactly one displacement across worlds and session types', () => {
  let checked = 0;
  for (const world of WORLDS) {
    for (const sessionType of SESSION_TYPES) {
      for (let seed = 1; seed <= 60; seed++) {
        const tasks = generateSessionTasks({
          world,
          sessionType,
          topicIds: PHYSICS_SCOPE,
          srs: {},
          seed,
        });
        for (const task of tasks) {
          if (task.formulaId !== 'p-kin-3' || task.kind === 'find_error') continue;
          if (task.kind === 'alchemist_valve' || !task.options) continue;
          checked++;
          const hits = task.options.filter((o) => FAMILY_KEYS.has(answerKey(o.label)));
          assert.equal(hits.length, 1, `${world}/${sessionType}/seed ${seed}: ${task.kind}`);
        }
      }
    }
  }
  assert.ok(checked > 0, 'the sweep must exercise p-kin-3 choice tasks');
});

// Injected pool members. The reordered alias carries no family tag, so only the text key
// (sorted sum terms) identifies it. The conditional alias states the displacement with different
// text and is identified only by its family tag: it is true because a = const.
const P3 = formula('p-kin-3');
const SYNTHETIC_ALIASES: FormulaItem[] = [
  {
    ...P3,
    id: 'syn-kin-reordered',
    latex: 's = \\frac{a t^2}{2} + v_0 t',
    rhsTokens: ['\\frac{a t^2}{2}', '+', 'v_0 t'],
    answerFamily: undefined,
    answerScope: undefined,
    vettedWrong: undefined,
  },
  {
    ...P3,
    id: 'syn-kin-conditional',
    latex: 's = \\frac{(v_0 + v) t}{2}',
    rhsTokens: ['\\frac{(v_0 + v) t}{2}'],
    answerFamily: DISPLACEMENT_FAMILY,
    answerScope: undefined,
    vettedWrong: undefined,
  },
];

test('p-kin-3 keeps one correct displacement with injected aliases in scoped, sparse and alias-only pools', () => {
  const oracle = new Set([...FAMILY_KEYS, ...SYNTHETIC_ALIASES.flatMap(keysOf)]);
  const pools: Array<[string, FormulaItem[]]> = [
    ['scoped', [...getFormulasByTopics(PHYSICS_SCOPE), ...SYNTHETIC_ALIASES]],
    ['sparse', [...getFormulasByTopics(['phy-kin']), ...SYNTHETIC_ALIASES]],
    ['alias-only', [P3, ...SYNTHETIC_ALIASES]],
  ];
  const choiceModes = MODES.filter((m) => m !== 'alchemist_valve');

  for (const [poolName, pool] of pools) {
    for (let seed = 1; seed <= SEED_SWEEP; seed++) {
      for (const mode of choiceModes) {
        const task = buildFormulaTask(mode, P3, pool, createRng(seed), seed % 40);
        assertOneCorrectDisplacement(task, mode, oracle);
        for (const alias of SYNTHETIC_ALIASES) {
          if (mode === 'assemble' || mode === 'crucible') {
            const seq = new Set(P3.rhsTokens);
            for (const tok of alias.rhsTokens) {
              if (seq.has(tok)) continue;
              assert.ok(!task.tokens!.includes(tok), `${poolName} seed ${seed} ${mode}: alias token "${tok}" offered`);
            }
            continue;
          }
          // The marked answer (and find-error's true p-kin-3 decoy 'ok1') may share the alias text key.
          const offered = task.options!.some(
            (o) => o.id !== task.correctOptionId && o.id !== 'ok1' && keysOf(alias).includes(answerKey(underlyingStatement(o.label))),
          );
          assert.equal(offered, false, `${poolName} seed ${seed} ${mode}: ${alias.id} offered as an option`);
        }
      }
    }
  }
});

test('every displacement card keeps one correct option when it is the target', () => {
  const pool = getFormulasByTopics(PHYSICS_SCOPE);
  for (const id of ['p-kin-3', 'p-kin-4', 'p-kin-5', 'p-kin-8']) {
    for (let seed = 1; seed <= 60; seed++) {
      const task = make('tower_quiz', id, seed, pool);
      const hits = task.options!.filter((o) => FAMILY_KEYS.has(answerKey(o.label)));
      assert.equal(hits.length, 1, `${id} seed ${seed}`);
    }
  }
});

test('sparse pools fall back to vetted alternatives only when no eligible card remains', () => {
  const p3 = formula('p-kin-3');
  const familyOnly = ALL_FORMULAS.filter((f) => f.answerFamily === DISPLACEMENT_FAMILY);

  const latexLabels = pickDistractorLabels(p3, familyOnly, createRng(3), 3, 'latex', true, familyOnly);
  assert.deepEqual(latexLabels, p3.vettedWrong, 'the vetted statements are offered when nothing else is eligible');

  const rhsLabels = pickDistractorLabels(p3, familyOnly, createRng(3), 3, 'rhs', true, familyOnly);
  assert.deepEqual(rhsLabels, [
    'v_0 t + \\frac{a t^2}{2}+2\\,\\text{м}',
    'v_0 t + \\frac{a t^2}{2}+3\\,\\text{м}',
    'v_0 t + \\frac{a t^2}{2}+4\\,\\text{м}',
  ]);

  const noVetted = pickDistractorLabels(p3, familyOnly, createRng(3), 3, 'latex', false, familyOnly);
  assert.deepEqual(noVetted, [], 'find-error options never take unreviewed wrong statements');
});

test('the global fallback always offers enough eligible wrong options for every choice mode', () => {
  for (const f of ALL_FORMULAS) {
    for (const mode of ['terminal_patch', 'sapper_wire', 'treasure_quiz', 'tower_quiz', 'bureau_evidence'] as const) {
      const task = buildFormulaTask(mode, f, ALL_FORMULAS, createRng(9), 0);
      const wrong = task.options!.filter((o) => o.id !== task.correctOptionId);
      assert.ok(wrong.length >= 2, `${f.id} ${mode} has ${wrong.length} wrong options`);
    }
  }
});

// ---- Determinism and stable identifiers --------------------------------------------------

test('same seed gives identical tasks; task IDs keep the card ID', () => {
  const a = generateSessionTasks({ world: 'tower', sessionType: 'survival', topicIds: PHYSICS_SCOPE, srs: {}, seed: 66 });
  const b = generateSessionTasks({ world: 'tower', sessionType: 'survival', topicIds: PHYSICS_SCOPE, srs: {}, seed: 66 });
  assert.deepEqual(a, b);
  for (const [idx, task] of a.entries()) {
    if (task.formulaId) assert.equal(task.id, `task-${idx}-${task.formulaId}`);
  }
});

test('the card ID in an SRS record matches the task formulaId', () => {
  const tasks = generateSessionTasks({ world: 'terminal', sessionType: 'training', topicIds: PHYSICS_SCOPE, srs: {}, seed: 12 });
  for (const task of tasks) {
    if (task.formulaId) assert.ok(FORMULA_MAP[task.formulaId], `unknown formulaId ${task.formulaId}`);
  }
});

test('all modes receive identical formula tasks for the same seed and topic pool', () => {
  const baseline = generateSessionTasks({
    world: 'classic',
    sessionType: 'timed',
    topicIds: PHYSICS_SCOPE,
    srs: {},
    seed: 99,
  });
  for (const world of WORLDS) {
    const other = generateSessionTasks({
      world,
      sessionType: 'timed',
      topicIds: PHYSICS_SCOPE,
      srs: {},
      seed: 99,
    });
    assert.deepEqual(other, baseline, `mode ${world} should have identical formula tasks`);
  }
});
