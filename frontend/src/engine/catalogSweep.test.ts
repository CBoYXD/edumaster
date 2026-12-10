import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { ALL_FORMULAS } from '../data/formulas';
import { TOPICS, TOPIC_MAP } from '../data/topics';
import { createRng } from './prng';
import { buildFormulaTask, type FormulaMode } from './taskGenerator';

const modes: FormulaMode[] = ['assemble', 'crucible', 'find_error', 'terminal_patch', 'sapper_wire', 'treasure_quiz', 'tower_quiz', 'bureau_evidence'];
const render = (value: string, label: string) => assert.doesNotThrow(
  () => katex.renderToString(value, { throwOnError: true, strict: false }), label,
);

test('all catalog cards have valid topic links and renderable LaTeX fields', () => {
  for (const card of ALL_FORMULAS) {
    assert.ok(TOPIC_MAP[card.topicId], card.id);
    assert.equal(TOPIC_MAP[card.topicId].subject, card.subject, card.id);
    const fields = [card.latex, card.lhs, card.wrongLatex, ...card.rhsTokens,
      ...card.variables.map(variable => variable.symbol), ...card.vettedWrong ?? [], ...card.rhsAliases ?? [],
      ...(card.distractorTokens ?? []), ...(card.alchemistIngredients ?? []),
      ...(card.relation?.conditions ? [card.relation.conditions] : []),
      ...(card.proportionality ? [card.proportionality.variableLatex] : []),
      ...(card.expressTarget ? [card.expressTarget.targetLatex, card.expressTarget.answerLatex, ...card.expressTarget.distractors] : [])];
    for (const field of fields) render(field, `${card.id}: ${field}`);
  }
});

test('topic labels contain the grades of all their cards and no topic is empty', () => {
  for (const topic of TOPICS) {
    const match = topic.grades.match(/(\d+)(?:[–-](\d+))?/);
    assert.ok(match, topic.id);
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    const cards = ALL_FORMULAS.filter(card => card.topicId === topic.id);
    assert.ok(cards.length, topic.id);
    for (const card of cards) assert.ok(card.grade >= first && card.grade <= last, `${topic.id}: ${card.id} grade ${card.grade}`);
  }
});

test('fixed-seed generation renders each card in all applicable formula modes', { timeout: 120000 }, () => {
  for (const card of ALL_FORMULAS) {
    const applicableModes = card.proportionality ? [...modes, 'alchemist_valve' as const] : modes;
    for (const mode of applicableModes) {
      for (const seed of [1, 47, 913]) {
        const task = buildFormulaTask(mode, card, ALL_FORMULAS, createRng(seed), 0);
        assert.equal(task.formulaId, card.id, `${card.id} ${mode}`);
        assert.equal(task.answerDisplayLatex, card.latex, `${card.id} ${mode}`);
        assert.equal(task.conditionLatex, card.relation?.conditions, `${card.id} ${mode}`);
        for (const field of [task.lhsLatex, task.formulaLatex, task.conditionLatex, task.answerDisplayLatex, ...(task.tokens ?? []), ...(task.options ?? []).filter(option => option.isLatex).map(option => option.label)]) {
          if (field) render(field, `${card.id} ${mode}: ${field}`);
        }
        if (task.options) assert.equal(task.options.filter(option => option.id === task.correctOptionId).length, 1, `${card.id} ${mode}`);
      }
    }
  }
});

test('exact duplicate relations have documented alternate instructional contexts', async () => {
  const { sameAnswer, isDistractorCandidate } = await import('./formulaContract');
  // Voltage addition and equality occur in grade-8 resistor circuits and grade-10 capacitor circuits.
  const expected = [['p-dc-11', 'p-es-12'], ['p-dc-12', 'p-es-13']];
  const byLatex = new Map<string, typeof ALL_FORMULAS>();
  for (const card of ALL_FORMULAS) {
    const key = card.latex.replace(/\s+/g, '');
    byLatex.set(key, [...byLatex.get(key) ?? [], card]);
  }
  const duplicates = [...byLatex.values()].filter(cards => cards.length > 1)
    .map(cards => cards.map(card => card.id).sort()).sort((a, b) => a[0].localeCompare(b[0]));
  assert.deepEqual(duplicates, expected.map(ids => ids.sort()).sort((a, b) => a[0].localeCompare(b[0])));
  for (const ids of expected) {
    const [a, b] = ids.map(id => ALL_FORMULAS.find(card => card.id === id)!);
    assert.ok(a.answerFamily && a.answerFamily === b.answerFamily);
    assert.notEqual(a.grade, b.grade);
    assert.notEqual(a.topicId, b.topicId);
    assert.ok(sameAnswer(a, b));
    assert.equal(isDistractorCandidate(a, b), false);
    assert.equal(isDistractorCandidate(b, a), false);
  }
});
