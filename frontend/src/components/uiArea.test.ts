import test from 'node:test';
import assert from 'node:assert/strict';
import { getUiArea } from './uiArea.ts';

test('formula and training screens wear the notebook', () => {
  assert.equal(getUiArea(undefined, 'curriculum', 'offline'), 'notebook');
  assert.equal(getUiArea(undefined, 'leaderboard', 'offline'), 'notebook');
});

test('the mode lobby, team entry and the online ratings wear the match', () => {
  assert.equal(getUiArea(undefined, 'worlds', 'offline'), 'match');
  assert.equal(getUiArea(undefined, 'team', 'offline'), 'match');
  assert.equal(getUiArea(undefined, 'leaderboard', 'online'), 'match');
});

test('a running session decides over the tab behind it', () => {
  assert.equal(getUiArea('team', 'curriculum', 'offline'), 'match');
  assert.equal(getUiArea('training', 'team', 'offline'), 'notebook');
  assert.equal(getUiArea('timed', 'leaderboard', 'online'), 'notebook');
  assert.equal(getUiArea('survival', 'team', 'online'), 'notebook');
  assert.equal(getUiArea('timed', 'worlds', 'offline'), 'notebook');
  assert.equal(getUiArea('training', 'worlds', 'online'), 'notebook');
  assert.equal(getUiArea('team', 'worlds', 'offline'), 'match');
});

test('a remembered online board does not change the other tabs', () => {
  assert.equal(getUiArea(undefined, 'worlds', 'online'), 'match');
  assert.equal(getUiArea(undefined, 'curriculum', 'online'), 'notebook');
});
