import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { FORMULA_MAP } from '../data/formulas';
import { TOPIC_MAP } from '../data/topics';
import sources from '../data/formulas/sources.json';

// The first page was checked against the rendered UCEQA sheet. Remaining pages are open.
const pageOne = [
  'p-kin-10', 'p-kin-11', 'p-kin-12', 'p-kin-13', 'p-kin-14', 'p-kin-15',
  'p-kin-16', 'p-kin-17', 'p-kin-18', 'p-dyn-7', 'p-dyn-8', 'p-stat-6',
  'p-stat-7', 'p-stat-8',
];

const laterPages = [
  'p-cons-7', 'p-cons-8', 'p-cons-9', 'p-cons-10',
  'p-mkt-7', 'p-mkt-8', 'p-mkt-9', 'p-mkt-10', 'p-mkt-11', 'p-mkt-12',
  'p-mkt-13', 'p-mkt-14', 'p-mkt-15', 'p-th-6', 'p-es-6', 'p-es-7',
  'p-es-8', 'p-dc-6', 'p-dc-7', 'p-mag-6', 'p-mag-7', 'p-osc-6',
  'p-osc-7', 'p-emw-4', 'p-emw-5', 'p-opt-5', 'p-opt-6', 'p-opt-7',
  'p-th-10', 'p-es-15', 'p-es-16', 'p-es-17', 'p-dc-14', 'p-emw-8',
  'p-mkt-19', 'p-mkt-20', 'p-th-7', 'p-th-8', 'p-th-9',
  'p-es-9', 'p-es-10', 'p-es-11', 'p-es-12', 'p-es-13', 'p-es-14',
  'p-dc-8', 'p-dc-9', 'p-dc-10', 'p-dc-11', 'p-dc-12', 'p-dc-13',
  'p-rq-7', 'p-rq-8', 'p-rq-9', 'p-rq-12', 'p-emw-6', 'p-emw-7', 'p-opt-8', 'p-med-1', 'p-med-2', 'p-med-3', 'p-med-4',
];

test('sheet additions have stable distinct IDs, registered topics, sources and valid LaTeX', () => {
  const additions = [...pageOne, ...laterPages];
  assert.equal(new Set(additions).size, additions.length);
  assert.ok(sources.sources.some((s) => s.id === 'nmt-physics-sheet-2026'));
  for (const id of additions) {
    const card = FORMULA_MAP[id];
    assert.ok(card, id);
    assert.equal(card.subject, 'physics', id);
    assert.ok(TOPIC_MAP[card.topicId], id);
    assert.ok(card.sources?.includes('nmt-physics-sheet-2026'), id);
    for (const latex of [card.latex, card.wrongLatex, card.relation?.conditions]) {
      if (latex) assert.doesNotThrow(() => katex.renderToString(latex, { throwOnError: true }), `${id}: ${latex}`);
    }
  }
});

test('first-page additions state division and signed motion boundaries', () => {
  assert.match(FORMULA_MAP['p-kin-10'].relation?.conditions ?? '', /t_i>0/);
  for (const id of ['p-kin-14', 'p-kin-15']) {
    assert.match(FORMULA_MAP[id].relation?.conditions ?? '', /t>0/);
    assert.match(FORMULA_MAP[id].relation?.conditions ?? '', /N>0/);
  }
  assert.match(FORMULA_MAP['p-kin-11'].intuition, /від’ємною/);
  assert.match(FORMULA_MAP['p-dyn-8'].intuition, /різні тіла/);
  assert.match(FORMULA_MAP['p-stat-8'].relation?.conditions ?? '', /S>0/);
});

test('adopted grade-eight mechanics retains the inherited card IDs', () => {
  for (const id of ['p-stat-2', 'p-cons-2', 'p-cons-3', 'p-cons-4', 'p-cons-5', 'p-cons-6']) {
    assert.equal(FORMULA_MAP[id]?.grade, 8, id);
  }
});
