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

test('first-page additions have stable distinct IDs, registered topics, sources and valid LaTeX', () => {
  assert.equal(new Set(pageOne).size, pageOne.length);
  assert.ok(sources.sources.some((s) => s.id === 'nmt-physics-sheet-2026'));
  for (const id of pageOne) {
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
