import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FORMULAS, FORMULA_MAP } from '../data/formulas';
import { createRng } from './prng';
import { buildFormulaTask } from './taskGenerator';

/** Independent numerical oracle for the finite radical values in the angle tables. */
function numericRadical(source: string): number | undefined {
  const text = source.replace(/\s|\\(?:left|right)/g, '');
  let i = 0;
  function atom(singleToken = false): number {
    let sign = 1;
    if (text[i] === '-') { sign = -1; i++; }
    if (text[i] === '+') i++;
    if (text[i] === '{') {
      i++;
      const value = atom();
      if (text[i++] !== '}') throw Error('unclosed group');
      return sign * value;
    }
    if (text.startsWith('\\sqrt', i)) {
      i += 5;
      return sign * Math.sqrt(atom(true));
    }
    if (text.startsWith('\\frac', i)) {
      i += 5;
      const numerator = atom(true);
      const denominator = atom(true);
      if (denominator === 0) throw Error('zero denominator');
      return sign * numerator / denominator;
    }
    const match = text.slice(i).match(singleToken ? /^\d/ : /^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) throw Error('not a supported numerical constant');
    i += match[0].length;
    return sign * Number(match[0]);
  }
  try {
    const result = atom();
    return i === text.length && Number.isFinite(result) ? result : undefined;
  } catch {
    return undefined;
  }
}

test('angle-table numeric oracle recognizes equivalent forms and rejects invalid values', () => {
  assert.ok(Math.abs(numericRadical('\\frac{1}{\\sqrt{3}}')! - numericRadical('\\frac{\\sqrt{3}}{3}')!) < 1e-12);
  assert.equal(numericRadical('-\\frac{2}{2}'), -1);
  assert.equal(numericRadical('\\frac12'), 0.5);
  assert.equal(numericRadical('\\frac{1}{0}'), undefined);
  assert.equal(numericRadical('x+1'), undefined);
});

test('generated table fragments contain one numerically correct value across fixed seeds', () => {
  for (let number = 1; number <= 38; number++) {
    const card = FORMULA_MAP[`m-trig-t${number}`];
    const expected = numericRadical(card.rhsTokens.join(' '));
    assert.notEqual(expected, undefined, card.id);
    for (let seed = 1; seed <= 50; seed++) {
      const task = buildFormulaTask('terminal_patch', card, ALL_FORMULAS, createRng(seed), 0);
      const matches = task.options!.filter(option => {
        const value = numericRadical(option.label);
        return value !== undefined && Math.abs(value - expected!) < 1e-12;
      });
      assert.equal(matches.length, 1, `${card.id}, seed ${seed}: ${task.options!.map(o => o.label).join(', ')}`);
    }
  }
});

test('every supported literal numeric answer has one matching value across fixed seeds', () => {
  let supported = 0;
  for (const card of ALL_FORMULAS) {
    const expected = numericRadical(card.rhsTokens.join(' '));
    if (expected === undefined) continue;
    supported++;
    for (let seed = 1; seed <= 50; seed++) {
      const task = buildFormulaTask('terminal_patch', card, ALL_FORMULAS, createRng(seed), 0);
      const matchCount: number = task.options!.filter(option => {
        const value = numericRadical(option.label);
        return value !== undefined && Math.abs(value - expected) < 1e-12;
      }).length;
      assert.equal(matchCount, 1, `${card.id}, seed ${seed}: ${task.options!.map(o => o.label).join(', ')}`);
    }
  }
  assert.ok(supported >= 49, `Only ${supported} literal numeric targets were checked`);
});

test('half-angle and integer-ratio aliases cannot appear as alternate fragments', () => {
  const halfAngle = '\\frac{2\\tan\\frac{\\alpha}{2}}{1 + \\tan^2\\frac{\\alpha}{2}}';
  const pairs = [
    ['m-trig-a13', '\\sin\\alpha'], ['m-trig-b20', halfAngle], ['m-ext-2', halfAngle],
    ['m-stp-9', '\\frac{2}{1}'], ['m-ext-10', '2'],
  ];
  for (const [id, alias] of pairs) {
    const card = FORMULA_MAP[id];
    assert.ok(card.rhsAliases?.includes(alias), id);
    for (let seed = 1; seed <= 211; seed++) {
      const task = buildFormulaTask('terminal_patch', card, ALL_FORMULAS, createRng(seed), 0);
      assert.ok(task.options!.every(option => option.id === task.correctOptionId || option.label !== alias), `${id}: ${seed}`);
    }
  }
  for (const alpha of [-2, 0, 0.3, 1, 2]) {
    const t = Math.tan(alpha / 2);
    assert.ok(Math.abs(2 * t / (1 + t * t) - Math.sin(alpha)) < 1e-12);
  }
  assert.equal(2 / 1, 2);
});
