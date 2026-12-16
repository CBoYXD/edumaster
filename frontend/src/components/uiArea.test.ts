import test from 'node:test';
import assert from 'node:assert/strict';
import { getUiArea } from './uiArea.ts';

test('every tab and session renders inside the single unified Pro Arena shell', () => {
  assert.equal(getUiArea(undefined, 'curriculum'), 'arena');
  assert.equal(getUiArea(undefined, 'duels'), 'arena');
  assert.equal(getUiArea(undefined, 'leaderboard'), 'arena');
  assert.equal(getUiArea('training', 'curriculum'), 'arena');
  assert.equal(getUiArea('timed', 'duels'), 'arena');
  assert.equal(getUiArea('team', 'duels'), 'arena');
});
