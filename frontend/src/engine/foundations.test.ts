import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_FORMULAS, FORMULA_MAP, getFormulasByTopics } from '../data/formulas';
import { TOPIC_MAP } from '../data/topics';
import algebra from '../data/formulas/math_algebra_7_9.json';
import geometry from '../data/formulas/math_geometry.json';
import vectors from '../data/formulas/math_vectors_stereo.json';
import ledger from '../data/formulas/ledger.json';
import sources from '../data/formulas/sources.json';
import baseIdFixture from './fixtures/formula-ids.base.json';
import type { FormulaSeed, SrsMap } from '../types/curriculum';
import { answerKey, premiseLatex, resolveRelation } from './formulaContract';
import { getTopicMastery, updateSrsRecord } from './srs';
import { generateSessionTasks } from './taskGenerator';

/**
 * Grade-9 vector cards are the foundation scope. Step 3 moved the 3D statements to grade 11 and
 * added their grade-9 plane siblings, so the scope is selected by grade, not by a fixed id list.
 */
const FOUNDATION: FormulaSeed[] = [
  ...(algebra as FormulaSeed[]),
  ...(geometry as FormulaSeed[]),
  ...((vectors as FormulaSeed[]).filter((c) => c.grade === 9)),
];

const NEW_TOPICS = ['alg-num', 'alg-linear', 'alg-rat', 'alg-func', 'geo-angles', 'geo-transf'];
const SOURCE_IDS = new Set(sources.sources.map((s) => s.id));
const ALLOWED_CONNECTORS: Record<string, string[] | null> = {
  equality: ['='],
  equivalence: ['\\iff'],
  implication: ['\\Rightarrow'],
  inequality: ['<', '>', '\\le', '\\leq', '\\ge', '\\geq'],
  standalone: null,
};

test('source registry: unique ids, known status, every foundation card has resolvable sources', () => {
  const ids = sources.sources.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate source id');
  for (const s of sources.sources) {
    assert.ok(['fetched', 'partial', 'unverified', 'derived'].includes(s.status), `status of ${s.id}`);
    assert.ok(s.checked.length > 0, `no check note for ${s.id}`);
  }
  for (const card of FOUNDATION) {
    assert.ok(card.sources && card.sources.length > 0, `unsourced foundation card ${card.id}`);
    for (const id of card.sources ?? []) {
      assert.ok(SOURCE_IDS.has(id), `${card.id} cites unknown source ${id}`);
    }
  }
});

test('every foundation card has a wrong statement that is not its own statement', () => {
  for (const card of FOUNDATION) {
    assert.notEqual(
      answerKey(card.wrongLatex),
      answerKey(card.latex),
      `${card.id}: wrongLatex equals the card statement`,
    );
  }
});

test('relation kind and connector agree for every explicit relation in the foundation files', () => {
  for (const card of FOUNDATION) {
    if (card.relation === undefined) continue;
    const { kind, connector } = card.relation;
    assert.ok(kind in ALLOWED_CONNECTORS, `${card.id}: unknown kind ${kind}`);
    const allowed = ALLOWED_CONNECTORS[kind];
    if (allowed === null) {
      assert.equal(connector, null, `${card.id}: standalone must draw no connector`);
    } else {
      assert.ok(connector !== null && allowed.includes(connector), `${card.id}: ${kind} with ${connector}`);
    }
  }
});

test('premise and connector are drawn only as the card states them', () => {
  const byId = (id: string) => {
    const card = FOUNDATION.find((c) => c.id === id);
    assert.ok(card, `missing ${id}`);
    return card;
  };
  assert.equal(premiseLatex(byId('m-quad-19')), '\\ell_1 \\parallel \\ell_2 \\iff');
  assert.equal(premiseLatex(byId('m-quad-20')), 'k_2 = 0,\\; \\nexists\\, k_1 \\Rightarrow');
  assert.equal(premiseLatex(byId('m-tri-18')), 'c <');
  assert.equal(premiseLatex(byId('m-quad-17')), undefined, 'a standalone statement draws nothing');
  assert.equal(resolveRelation(byId('m-pow-14')).connector, '=');
  assert.equal(resolveRelation(byId('m-quad-10')).kind, 'equality', 'perpendicular product is a formula, not an equivalence');
});

test('ledger: added ids equal the new foundation ids, and each is listed in a covered row', () => {
  const baseSet = new Set(baseIdFixture.ids);
  const newIds = FOUNDATION.map((c) => c.id).filter((id) => !baseSet.has(id)).sort();
  assert.deepEqual([...ledger.addedCardIds].sort(), newIds, 'addedCardIds must list exactly the new ids');

  const covered = new Set(
    ledger.sourceCoverage.filter((row) => row.status === 'covered').flatMap((row) => row.cardIds),
  );
  for (const id of ledger.addedCardIds) {
    assert.ok(covered.has(id), `${id} is not in a covered row of sourceCoverage`);
  }
});

test('ledger: source coverage rows point at real cards and carry a valid status', () => {
  const allowed = new Set(['covered', 'claim-removed', 'handed-forward', 'audited', 'beyond-program']);
  for (const row of ledger.sourceCoverage) {
    assert.ok(allowed.has(row.status), `row status ${row.status}: ${row.row}`);
    for (const id of row.cardIds) {
      assert.ok(FORMULA_MAP[id], `${row.row}: unknown card ${id}`);
    }
    if (row.status === 'covered') assert.ok(row.cardIds.length > 0, `covered row without cards: ${row.row}`);
    if (row.status === 'claim-removed') assert.equal(row.cardIds.length, 0, row.row);
    // `stage` is optional on rows (JSON import types it per-row), so read it through a narrow view.
    const stage = (row as { stage?: string }).stage;
    if (row.status === 'handed-forward') assert.ok(stage && stage.length > 0, row.row);
  }
});

test('ledger: closed areas are closed and open areas are open with a stage', () => {
  for (const entry of ledger.closedCoverage) assert.equal(entry.status, 'closed', entry.area);
  for (const entry of ledger.openCoverage) {
    assert.equal(entry.status, 'open', entry.area);
    assert.ok(entry.stage.length > 0, entry.area);
  }
});

test('filters: every new topic is registered, has cards, and returns only its own cards', () => {
  for (const topicId of NEW_TOPICS) {
    assert.ok(TOPIC_MAP[topicId], `topic ${topicId} is not registered`);
    const filtered = getFormulasByTopics([topicId]);
    assert.ok(filtered.length > 0, `topic ${topicId} has no cards`);
    assert.ok(filtered.every((f) => f.topicId === topicId), `${topicId} filter leaked another topic`);
    assert.deepEqual(
      filtered.map((f) => f.id),
      ALL_FORMULAS.filter((f) => f.topicId === topicId).map((f) => f.id),
    );
  }
});

test('filters: no card falls back to the generic branch (every topicId is registered)', () => {
  const orphans = ALL_FORMULAS.filter((f) => f.branch === 'Загальний курс').map((f) => f.id);
  assert.deepEqual(orphans, []);
});

test('filters: a multi-topic selection is the union of its topics, with no duplicates', () => {
  const pick = ['alg-linear', 'alg-func', 'geo-transf'];
  const union = getFormulasByTopics(pick).map((f) => f.id);
  assert.equal(new Set(union).size, union.length, 'duplicate cards in a multi-topic filter');
  const expected = ALL_FORMULAS.filter((f) => pick.includes(f.topicId)).map((f) => f.id);
  assert.deepEqual(union, expected);
});

test('SRS persistence: records keyed by existing ids survive a JSON round trip unchanged', () => {
  const now = 1_800_000_000_000;
  let srs: SrsMap = {};
  for (const id of ['m-fsu-9', 'm-quad-9', 'm-prog-7']) {
    srs = { ...srs, [id]: updateSrsRecord(undefined, id, true, 4200, now) };
  }
  const restored: SrsMap = JSON.parse(JSON.stringify(srs));
  assert.deepEqual(restored, srs, 'round trip changed a record');

  for (const topicId of ['alg-fsu', 'alg-quad', 'alg-prog']) {
    assert.equal(
      getTopicMastery(topicId, ALL_FORMULAS, restored),
      getTopicMastery(topicId, ALL_FORMULAS, srs),
      `mastery of ${topicId} changed after the round trip`,
    );
  }
});

test('SRS persistence: cards added in step 2 start with no record and no mastery', () => {
  const srs: SrsMap = {};
  for (const topicId of NEW_TOPICS) {
    assert.equal(getTopicMastery(topicId, ALL_FORMULAS, srs), 0, `${topicId} starts above zero`);
  }
  assert.equal(srs['m-lin-1'], undefined);
});

test('SRS persistence: a session for a new topic runs on a restored SRS map and stays in the topic', () => {
  const now = 1_800_000_000_000;
  const srs: SrsMap = JSON.parse(
    JSON.stringify({ 'm-lin-1': updateSrsRecord(undefined, 'm-lin-1', false, 9000, now) }),
  );
  const tasks = generateSessionTasks({
    world: 'terminal',
    sessionType: 'training',
    topicIds: ['alg-linear'],
    srs,
    seed: 7,
  });
  assert.ok(tasks.length > 0, 'no tasks for alg-linear');
  for (const task of tasks) {
    assert.equal(task.topicId, 'alg-linear', `task ${task.id} left the selected topic`);
    if (task.formulaId) assert.equal(FORMULA_MAP[task.formulaId]?.topicId, 'alg-linear');
  }
});
