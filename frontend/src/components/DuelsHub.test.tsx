import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';

import { WORLD_CONFIGS, WORLD_MAP } from '../data/topics';
import type { BattleActions } from '../hooks/useBattleSocket';
import type { PlayerProfile, WorldMode } from '../types/curriculum';
import { DuelsHub } from './DuelsHub';

const noop = () => {};

const ACTIONS: BattleActions = {
  queueJoin: noop,
  queueLeave: noop,
  createRoom: noop,
  joinRoom: noop,
  switchTeam: noop,
  setReady: noop,
  leaveRoom: noop,
  requestHint: noop,
  submitAnswer: noop,
  retrySettlement: noop,
};

const GUEST_PROFILE: PlayerProfile = {
  id: 'guest-1',
  uid: null,
  callsign: 'Гість',
  isAuthenticated: false,
  offlineTotalScore: 0,
  offlineBestScore: 0,
  offlineGamesPlayed: 0,
  offlineTotalCorrect: 0,
  offlineTotalAnswered: 0,
  offlineBestStreak: 0,
  onlineRatingPoints: 1000,
  onlineMatchesPlayed: 0,
  onlineWins: 0,
  onlineTotalScore: 0,
  createdAt: 0,
};

const AUTH_PROFILE: PlayerProfile = {
  ...GUEST_PROFILE,
  uid: 'user-1',
  callsign: 'Майстер',
  isAuthenticated: true,
  onlineRatingPoints: 1280,
};

function renderDuels(
  selectedWorld: WorldMode = 'terminal',
  profile: PlayerProfile = AUTH_PROFILE,
): string {
  return renderToStaticMarkup(
    <DuelsHub
      selectedWorld={selectedWorld}
      onSelectWorld={noop}
      onOpenTutorial={noop}
      profile={profile}
      connection="open"
      queue={null}
      queueNotice={null}
      syncedAt={Date.now()}
      error={null}
      actions={ACTIONS}
      onSignIn={noop}
    />,
  );
}

test('shows all duel modes as selectable cards with test ids', () => {
  const html = renderDuels('terminal');
  for (const world of WORLD_CONFIGS) {
    assert.match(html, new RegExp(`data-testid="world-card-${world.id}"`));
    assert.ok(html.includes(world.name), world.name);
    assert.ok(html.includes(world.mechanicPrimary), world.mechanicPrimary);
  }
  assert.equal(html.match(/data-testid="world-card-/g)?.length, WORLD_CONFIGS.length);
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 3);
  assert.ok(html.includes(WORLD_MAP.terminal.tagline));
  assert.doesNotMatch(html, /images\/worlds|<img\b/);
  assert.equal(html.match(/class="mode-icon"/g)?.length, WORLD_CONFIGS.length);
});

test('has no offline point sessions or solo timed/survival buttons', () => {
  const html = renderDuels();
  assert.ok(!html.includes('Забіг на час'));
  assert.ok(!html.includes('Виживання'));
  assert.ok(!html.includes('Офлайн-рейтинг'));
  assert.ok(!html.includes('Офлайн-сесія'));
});

test('offers 1v1 matchmaking, room creation, and mode tutorial without 2v2 or trial rounds', () => {
  const html = renderDuels('sapper', AUTH_PROFILE);
  assert.ok(!html.includes('Команди 2 на 2'));
  assert.ok(!html.includes('world-card-tower'));
  assert.ok(!html.includes('world-card-alchemist'));
  assert.ok(!html.includes('world-card-bureau'));
  assert.ok(!html.includes('sandbox-start-btn'));
  assert.ok(!html.includes('Пробний раунд'));
  assert.ok(html.includes('Знайти суперника'));
  assert.ok(html.includes('Створити кімнату'));
  assert.ok(html.includes('Код кімнати від друга'));
  assert.match(html, /data-testid="open-tutorial-btn"/);
});

test('prompts guests to sign in for online duels while keeping mode tutorial accessible', () => {
  const html = renderDuels('treasure', GUEST_PROFILE);
  assert.ok(html.includes('Увійти для дуелей'));
  assert.ok(!html.includes('Знайти суперника'));
  assert.match(html, /data-testid="open-tutorial-btn"/);
});

test('renders duel topic chips, per-mode difficulty buttons, and ELO multiplier badge', () => {
  const html = renderDuels('classic', AUTH_PROFILE);
  assert.match(html, /data-testid="duel-topic-all"/);
  assert.match(html, /data-testid="duel-topic-algebra"/);
  assert.match(html, /data-testid="duel-topic-thermo_electro"/);
  assert.match(html, /data-testid="duel-diff-easy"/);
  assert.match(html, /data-testid="duel-diff-medium"/);
  assert.match(html, /data-testid="duel-diff-hard"/);
  assert.match(html, /data-testid="elo-multiplier-badge"/);
});
