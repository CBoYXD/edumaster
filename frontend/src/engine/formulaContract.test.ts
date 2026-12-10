import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_FORMULAS } from '../data/formulas';
import ledger from '../data/formulas/ledger.json';
import baseIdFixture from './fixtures/formula-ids.base.json';
import type { FormulaSeed } from '../types/curriculum';
import {
  answerKey,
  inferRelation,
  isDistractorCandidate,
  premiseLatex,
  resolveRelation,
  sameAnswer,
  topLevelConnectors,
  validateFormulaSeeds,
} from './formulaContract';

function card(overrides: Partial<FormulaSeed> = {}): FormulaSeed {
  return {
    id: 'x-1',
    subject: 'physics',
    topicId: 'phy-kin',
    title: 'Тестова картка',
    grade: 9,
    difficulty: 1,
    latex: 's = v t',
    lhs: 's',
    rhsTokens: ['v t'],
    wrongLatex: 's = v',
    errorHint: '',
    detectiveClue: '',
    alchemistIngredients: [],
    variables: [],
    intuition: '',
    ...overrides,
  };
}

test('topLevelConnectors reads connectors outside braces and ignores text and fractions', () => {
  assert.deepEqual(topLevelConnectors('\\frac{a}{b} = \\frac{c}{d} \\iff ad = bc'), ['=', '\\iff', '=']);
  assert.deepEqual(topLevelConnectors('\\text{a = b} \\sqrt{x}'), []);
  assert.deepEqual(topLevelConnectors('\\frac{a + b}{2} \\ge \\sqrt{ab}'), ['\\ge']);
  assert.deepEqual(topLevelConnectors('k \\in \\mathbb{Z}'), [], '\\in is a condition, not a connector');
});

test('inferRelation draws = only when every top-level connector is =, and never for a mixed statement', () => {
  assert.deepEqual(inferRelation('S_n = S_0 \\left(1 + \\frac{p}{100}\\right)^n'), {
    kind: 'equality',
    connector: '=',
  });
  assert.deepEqual(inferRelation('a = b = c'), { kind: 'equality', connector: '=' }, 'a chain is still equality');
  assert.deepEqual(inferRelation('a \\iff b'), { kind: 'standalone', connector: null });
  assert.deepEqual(
    inferRelation('x = y \\iff z'),
    { kind: 'standalone', connector: null },
    'mixed connectors must be stated, not guessed',
  );
});

test('resolveRelation prefers the explicit relation over inference', () => {
  const explicit = card({
    latex: 'a = b \\iff c',
    relation: { kind: 'equivalence', connector: '\\iff', conditions: 'b \\ne 0' },
  });
  assert.deepEqual(resolveRelation(explicit), explicit.relation);
  assert.deepEqual(resolveRelation(card()), { kind: 'equality', connector: '=' });
});

test('premiseLatex joins premise and connector; a standalone card draws nothing', () => {
  const explicit = card({
    lhs: '\\frac{a}{b} = \\frac{c}{d}',
    latex: '\\frac{a}{b} = \\frac{c}{d} \\iff ad = bc',
    relation: { kind: 'equivalence', connector: '\\iff' },
  });
  assert.equal(premiseLatex(explicit), '\\frac{a}{b} = \\frac{c}{d} \\iff');
  assert.equal(premiseLatex(card({ lhs: 's' })), 's =', 'inferred equality keeps the source connector');
  assert.equal(premiseLatex(card({ lhs: 'x', latex: 'x \\le 3', rhsTokens: ['3'] })), undefined);
});

test('answerKey ignores spacing, layout commands and the order of top-level sum terms', () => {
  assert.equal(
    answerKey('s = v_0 t + \\frac{a t^2}{2}'),
    answerKey('s = \\frac{a t^2}{2} + v_0 t'),
    'reordered terms are one statement',
  );
  assert.equal(answerKey('s = \\left( v_0 t \\right)'), answerKey('s=(v_0t)'));
  assert.notEqual(answerKey('s = v_0 t + \\frac{a t^2}{2}'), answerKey('s = v_0 t + a t^2'), 'a missing /2 is a different statement');
  assert.notEqual(answerKey('s = v_0 t - \\frac{a t^2}{2}'), answerKey('s = v_0 t + \\frac{a t^2}{2}'));
});

test('sameAnswer treats a family member as the same answer even when its text differs', () => {
  const target = card({ id: 'kin-a', answerFamily: 'fam', latex: 's = v_0 t + \\frac{a t^2}{2}' });
  const familyAlias = card({ id: 'kin-b', answerFamily: 'fam', latex: 's = \\frac{v^2 - v_0^2}{2a}' });
  assert.equal(sameAnswer(target, familyAlias), true);
  assert.equal(isDistractorCandidate(target, familyAlias), false);
});

test('sameAnswer catches a reordered true alias that has no family tag', () => {
  const target = card({ id: 'kin-a', latex: 's = v_0 t + \\frac{a t^2}{2}' });
  const reordered = card({ id: 'kin-c', latex: 's = \\frac{a t^2}{2} + v_0 t' });
  assert.equal(isDistractorCandidate(target, reordered), false);
});

test('isDistractorCandidate accepts a different statement and rejects the authored wrong answer', () => {
  const target = card({
    id: 'kin-a',
    answerFamily: 'fam',
    latex: 's = v_0 t + \\frac{a t^2}{2}',
    wrongLatex: 's = v_0 t + a t^2',
  });
  const other = card({ id: 'vel-1', latex: 'v = v_0 + a t', lhs: 'v', rhsTokens: ['v_0 + a t'] });
  const duplicatesWrong = card({ id: 'kin-w', latex: 's = v_0 t + a t^2' });
  assert.equal(isDistractorCandidate(target, other), true);
  assert.equal(isDistractorCandidate(target, duplicatesWrong), false);
});

test('validateFormulaSeeds accepts a clean card and reports each failure path', () => {
  assert.deepEqual(validateFormulaSeeds([card()]), []);

  const duplicate = validateFormulaSeeds([card(), card()]);
  assert.deepEqual(duplicate.map((i) => i.code), ['duplicate-id']);

  const implicit = validateFormulaSeeds([
    card({ latex: 'x \\iff y', lhs: 'x', rhsTokens: ['y'] }),
  ]);
  assert.ok(implicit.some((i) => i.code === 'relation-implicit'));

  const missingConnector = validateFormulaSeeds([
    card({ relation: { kind: 'equivalence', connector: '\\iff' } }),
  ]);
  assert.deepEqual(missingConnector.map((i) => i.code), ['connector-not-in-latex']);

  const missingToken = validateFormulaSeeds([card({ rhsTokens: ['w z'] })]);
  assert.deepEqual(missingToken.map((i) => i.code), ['token-not-in-latex']);

  const empty = validateFormulaSeeds([card({ rhsTokens: [] })]);
  assert.deepEqual(empty.map((i) => i.code), ['empty-result']);

  const noConnector = validateFormulaSeeds([
    card({ relation: { kind: 'implication', connector: null } }),
  ]);
  assert.deepEqual(noConnector.map((i) => i.code), ['relation-implicit']);
});

test('validateFormulaSeeds checks coordinate counts against the declared dimension', () => {
  const twoD = card({
    latex: 'k\\vec{a} = (ka_x;\\; ka_y)',
    lhs: 'k\\vec{a}',
    rhsTokens: ['(ka_x;\\; ka_y)'],
    dimension: 2,
    relation: { kind: 'equality', connector: '=' },
  });
  assert.deepEqual(validateFormulaSeeds([twoD]), [], 'matching dimension passes');

  const wrong = { ...twoD, dimension: 3 as const };
  const issues = validateFormulaSeeds([wrong]);
  assert.deepEqual(issues.map((i) => i.code), ['dimension-mismatch']);
});

test('catalog validation issues equal the ledger open list exactly, and fixed cards are clean', () => {
  const actual = validateFormulaSeeds(ALL_FORMULAS)
    .map((i) => `${i.formulaId}|${i.code}`)
    .sort();
  const acknowledged = (ledger.openValidationIssues as { formulaId: string; code: string }[])
    .map((i) => `${i.formulaId}|${i.code}`)
    .sort();
  assert.deepEqual(actual, acknowledged, 'a new catalog issue must be added to the ledger or fixed');

  const fixed = new Set(ledger.fixed.map((f) => f.formulaId));
  const fixedIssues = actual.filter((key) => fixed.has(key.split('|')[0]));
  assert.deepEqual(fixedIssues, [], 'corrected cards must validate cleanly');
});

test('ledger entries point at real cards and every open coverage area has an owner and status', () => {
  const ids = new Set(ALL_FORMULAS.map((f) => f.id));
  for (const entry of ledger.fixed) {
    assert.ok(ids.has(entry.formulaId), `fixed entry for unknown card ${entry.formulaId}`);
  }
  for (const entry of ledger.openCoverage) {
    assert.ok(entry.stage.length > 0, `coverage area without a stage: ${entry.area}`);
    assert.equal(entry.status, 'open');
  }
});

test('stable IDs: every base-commit card ID is still present, with no duplicates', () => {
  const current = ALL_FORMULAS.map((f) => f.id);
  assert.equal(new Set(current).size, current.length, 'duplicate IDs in the catalog');
  const currentSet = new Set(current);
  const missing = baseIdFixture.ids.filter((id) => !currentSet.has(id));
  assert.deepEqual(missing, [], 'base IDs must not be removed or renamed (SRS records are keyed by them)');
  assert.equal(baseIdFixture.count, baseIdFixture.ids.length);
});

test('answer keys preserve physical labels in text subscripts', () => {
  const buoyancy = ALL_FORMULAS.find(f => f.id === 'p-stat-4')!;
  const efficiency = ALL_FORMULAS.find(f => f.id === 'p-cons-6')!;
  assert.notEqual(answerKey('A_{\\text{кор}}'), answerKey('A_{\\text{повн}}'));
  assert.notEqual(answerKey('\\rho_{\\text{р}}'), answerKey('\\rho_{\\text{тіла}}'));
  assert.notEqual(answerKey(buoyancy.latex), answerKey(buoyancy.wrongLatex));
  assert.notEqual(answerKey(efficiency.latex), answerKey(efficiency.wrongLatex));
});

test('another true relation for the same premise is excluded from distractors', () => {
  const target = card({ id: 'pressure-a', lhs: 'p', latex: 'p = nkT', rhsTokens: ['nkT'] });
  const alternate = card({ id: 'pressure-b', lhs: 'p', latex: 'p = \\frac{F}{S}', rhsTokens: ['\\frac{F}{S}'] });
  const unrelated = card({ id: 'work', lhs: 'A', latex: 'A = Fs', rhsTokens: ['Fs'] });
  assert.equal(isDistractorCandidate(target, alternate), false);
  assert.equal(isDistractorCandidate(target, unrelated), true);
});
