import test from 'node:test';
import assert from 'node:assert/strict';
import { awardAction } from './actionScore';

test('the action award is reduced by a single hint, floored at zero, and never changes the source result', () => {
  const original = { bonusPoints: 175, success: true };
  assert.deepEqual(awardAction(original, true), { bonusPoints: 174, success: true });
  assert.equal(awardAction(original, false).bonusPoints, 175);
  assert.equal(awardAction({ bonusPoints: 0 }, true).bonusPoints, 0);
});
