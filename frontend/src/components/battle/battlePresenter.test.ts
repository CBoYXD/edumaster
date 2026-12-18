import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { BattleRound, BattleSeat, BattleTeam, BattleView } from '../../types/battle';
import {
  canSubmitAnswer,
  cancelReasonText,
  describeBattle,
  describeQueue,
  ratingTier,
  remainingFor,
  remainingForQueue,
} from './battlePresenter';

const TEAMS: BattleTeam[] = [
  {
    id: 'alpha',
    name: 'Команда Альфа',
    colorHex: '#2563EB',
    bgClass: 'bg-blue-600',
    score: 0,
    seatCount: 1,
  },
  {
    id: 'omega',
    name: 'Команда Омега',
    colorHex: '#DC2626',
    bgClass: 'bg-red-600',
    score: 0,
    seatCount: 1,
  },
];

function seat(index: number, overrides: Partial<BattleSeat> = {}): BattleSeat {
  return {
    seatIndex: index,
    callsign: index === 0 ? 'Альфа' : 'Бета',
    teamId: index === 0 ? 'alpha' : 'omega',
    tierKey: 'novice',
    tierName: 'Новачок',
    ratingPoints: 1000,
    ready: false,
    connected: true,
    isHost: index === 0,
    isYou: index === 0,
    score: 0,
    ...overrides,
  };
}

function round(overrides: Partial<BattleRound> = {}): BattleRound {
  return {
    index: 0,
    total: 8,
    id: 'round-1',
    stem: 'Сила Ньютона F дорівнює:',
    choices: [
      { id: 'c-a', label: 'm·a' },
      { id: 'c-b', label: 'm/a' },
      { id: 'c-c', label: 'a/m' },
      { id: 'c-d', label: 'm+a' },
    ],
    deadlineInMs: 8000,
    revealed: false,
    correctChoiceId: null,
    myChoiceId: null,
    seatAnswers: [],
    ...overrides,
  };
}

function battle(overrides: Partial<BattleView> = {}): BattleView {
  return {
    roomCode: 'ABCDEF',
    seed: 42,
    format: 'duel',
    origin: 'queue',
    status: 'waiting',
    cancelReason: null,
    seats: [seat(0), seat(1, { isYou: false })],
    teams: TEAMS,
    round: null,
    result: null,
    deadlineInMs: 45000,
    settleRetryable: false,
    youSeatIndex: 0,
    serverNow: 0,
    ...overrides,
  };
}

describe('answering', () => {
  test('one open round is answerable with a single tap on any choice', () => {
    const playing = battle({ status: 'playing', round: round() });
    const screen = describeBattle(playing, 'open', 5000);
    assert.equal(screen.canAnswer, true);
    assert.deepEqual(
      screen.choices.map((choice) => choice.disabled),
      [false, false, false, false],
    );
    assert.equal(screen.stem, 'Сила Ньютона F дорівнює:');
    assert.equal(screen.roundLabel, 'Питання 1 з 8');
  });

  test('after my pick every choice is locked and mine is marked picked', () => {
    const picked = battle({ status: 'playing', round: round({ myChoiceId: 'c-b' }) });
    const screen = describeBattle(picked, 'open', 3000);
    assert.equal(screen.canAnswer, false);
    assert.equal(screen.choices.find((choice) => choice.id === 'c-b')?.state, 'picked');
    assert.equal(
      screen.choices.every((choice) => choice.disabled),
      true,
    );
  });

  test('the answer key is not shown before the reveal', () => {
    const open = battle({ status: 'playing', round: round({ correctChoiceId: null }) });
    assert.equal(
      describeBattle(open, 'open', 3000).choices.some((choice) => choice.state === 'correct'),
      false,
    );
  });

  test('after the reveal the correct choice and my wrong pick are marked, and nothing is tappable', () => {
    const revealed = battle({
      status: 'playing',
      round: round({ revealed: true, correctChoiceId: 'c-a', myChoiceId: 'c-b' }),
    });
    const screen = describeBattle(revealed, 'open', null);
    assert.equal(screen.choices.find((choice) => choice.id === 'c-a')?.state, 'correct');
    assert.equal(screen.choices.find((choice) => choice.id === 'c-b')?.state, 'wrong');
    assert.equal(screen.choices.find((choice) => choice.id === 'c-c')?.state, 'locked');
    assert.equal(screen.canAnswer, false);
  });

  test('a reconnecting socket or an expired round cannot be answered', () => {
    const playing = battle({ status: 'playing', round: round() });
    assert.equal(canSubmitAnswer(playing, 'reconnecting', 3000), false);
    assert.equal(canSubmitAnswer(playing, 'open', 0), false);
    assert.equal(canSubmitAnswer(battle({ status: 'settling' }), 'open', null), false);
  });
});

describe('waiting room', () => {
  test('a seated player can mark ready and the label reflects the current state', () => {
    const screen = describeBattle(battle(), 'open', 30000);
    assert.equal(screen.canToggleReady, true);
    assert.equal(screen.readyLabel, 'Я готовий');
    const ready = describeBattle(
      battle({ seats: [seat(0, { ready: true }), seat(1, { isYou: false })] }),
      'open',
      1,
    );
    assert.equal(ready.readyLabel, 'Скасувати готовність');
  });

  test('team switching is disabled in one-versus-one duels', () => {
    assert.equal(describeBattle(battle({ format: 'duel' }), 'open', 1000).canSwitchTeam, false);
  });

  test('the wait subtitle names how many players are still needed', () => {
    const screen = describeBattle(battle({ seats: [seat(0)] }), 'open', 1000);
    assert.ok(screen.subtitle.includes('Гравців 1 з 2'));
  });

  test('a disconnected ready player has a reconnect deadline, not a start countdown', () => {
    const seats = [seat(0, { ready: true }), seat(1, { ready: true, connected: false })];
    const queued = describeBattle(battle({ seats }), 'open', 60000);
    assert.match(queued.subtitle, /20 с.*матч буде скасовано/);
    assert.doesNotMatch(queued.subtitle, /Стартуємо за/);
    const friend = describeBattle(battle({ seats, origin: 'friend' }), 'open', 60000);
    assert.match(friend.subtitle, /місце звільниться/);
    const reconnected = describeBattle(
      battle({ seats: [seats[0], { ...seats[1], connected: true }] }),
      'open',
      60000,
    );
    assert.equal(reconnected.subtitle, 'Усі готові. Стартуємо.');
  });

  test('a viewer who is not seated cannot ready up', () => {
    const screen = describeBattle(battle({ youSeatIndex: null }), 'open', 1000);
    assert.equal(screen.canToggleReady, false);
  });
});

describe('settlement and outcome', () => {
  test('a failed settlement offers a retry only over a live socket', () => {
    const failed = battle({ status: 'failed', settleRetryable: true, deadlineInMs: 60000 });
    assert.equal(describeBattle(failed, 'open', 60000).canRetry, true);
    assert.equal(describeBattle(failed, 'reconnecting', 60000).canRetry, false);
  });

  test('settling blocks leaving; the copy promises no rating before the write', () => {
    const screen = describeBattle(battle({ status: 'settling' }), 'open', null);
    assert.equal(screen.canLeave, false);
    assert.equal(screen.title, 'Зберігаємо результат');
  });

  test('a win shows the rating change and the new rating', () => {
    const finished = battle({
      status: 'finished',
      result: {
        winnerTeamId: 'alpha',
        seats: [
          { seatIndex: 0, teamId: 'alpha', score: 800, ratingDelta: 35, ratingAfter: 1035 },
          { seatIndex: 1, teamId: 'omega', score: 0, ratingDelta: -15, ratingAfter: 985 },
        ],
      },
    });
    const screen = describeBattle(finished, 'open', null);
    assert.equal(screen.tone, 'success');
    assert.equal(screen.title, 'Перемога!');
    assert.equal(screen.ratingLine, 'Рейтинг: +35 → 1035');
  });

  test('a loss shows the negative delta from the loser seat', () => {
    const finished = battle({
      status: 'finished',
      youSeatIndex: 1,
      seats: [seat(0, { isYou: false }), seat(1)],
      result: {
        winnerTeamId: 'alpha',
        seats: [
          { seatIndex: 0, teamId: 'alpha', score: 800, ratingDelta: 35, ratingAfter: 1035 },
          { seatIndex: 1, teamId: 'omega', score: 0, ratingDelta: -15, ratingAfter: 985 },
        ],
      },
    });
    const screen = describeBattle(finished, 'open', null);
    assert.equal(screen.title, 'Поразка');
    assert.equal(screen.ratingLine, 'Рейтинг: -15 → 985');
  });

  test('a draw has no winner and a +10 delta for both seats', () => {
    const finished = battle({
      status: 'finished',
      result: {
        winnerTeamId: null,
        seats: [
          { seatIndex: 0, teamId: 'alpha', score: 400, ratingDelta: 10, ratingAfter: 1010 },
          { seatIndex: 1, teamId: 'omega', score: 400, ratingDelta: 10, ratingAfter: 1010 },
        ],
      },
    });
    assert.equal(describeBattle(finished, 'open', null).title, 'Нічия');
  });

  test('an unrated lost match explains why and lets the player go back to the lobby', () => {
    const lost = battle({
      status: 'cancelled',
      cancelReason: 'lost',
      seats: [],
      teams: [],
      youSeatIndex: null,
    });
    const screen = describeBattle(lost, 'open', null);
    assert.ok(screen.subtitle.includes('більше не активний на сервері'));
    assert.equal(screen.leaveLabel, 'Назад до лобі');
    assert.equal(screen.canLeave, true);
  });
});

describe('timers and copy', () => {
  test('the open round uses its own deadline, the waiting room uses its own', () => {
    const playing = battle({ status: 'playing', round: round({ deadlineInMs: 8000 }) });
    assert.equal(remainingFor(playing, 1500), 6500);
    assert.equal(
      remainingFor(battle({ status: 'playing', round: round({ revealed: true }) }), 1500),
      null,
    );
    assert.equal(remainingFor(battle({ deadlineInMs: 45000 }), 5000), 40000);
  });

  test('queue time left counts down from the server expiry', () => {
    assert.equal(
      remainingForQueue({ format: 'duel', expiresInMs: 300000, serverNow: 0 }, 10000),
      290000,
    );
    assert.ok(
      describeQueue({ format: 'duel', expiresInMs: 0, serverNow: 0 }, 0).title.includes('1 на 1'),
    );
  });

  test('rating tiers switch at the server thresholds', () => {
    assert.equal(ratingTier(999).name, 'Новачок');
    assert.equal(ratingTier(1000).name, 'Знавець');
    assert.equal(ratingTier(1100).name, 'Експерт');
    assert.equal(ratingTier(1250).name, 'Майстер');
  });

  test('every cancel reason has its own sentence', () => {
    const reasons = [
      'player_left',
      'disconnected',
      'lost',
      'not_ready',
      'expired',
      'settle_expired',
    ] as const;
    const texts = reasons.map((reason) => cancelReasonText(reason));
    assert.equal(new Set(texts).size, reasons.length);
  });
});

describe('live connection and two-versus-two readability', () => {
  test('without an open socket the round shows no answer prompt, and Leave still works', () => {
    const playing = battle({ status: 'playing', round: round() });
    for (const connection of ['closed', 'reconnecting'] as const) {
      const screen = describeBattle(playing, connection, 3000);
      assert.equal(screen.stem, null, connection);
      assert.deepEqual(screen.choices, [], connection);
      assert.equal(screen.canAnswer, false, connection);
      assert.equal(screen.timerSeconds, null, connection);
      assert.equal(screen.canLeave, true, connection);
    }
    assert.equal(describeBattle(playing, 'closed', 3000).tone, 'danger');
    assert.match(describeBattle(playing, 'closed', 3000).title, /Зв’язок/);
  });

  test('a closed socket in the waiting room says there is no connection and offers no ready toggle', () => {
    const waiting = describeBattle(battle(), 'closed', 1000);
    assert.match(waiting.subtitle, /^Немає зв’язку\. /);
    assert.equal(waiting.canToggleReady, false);
  });

  test('seats omit team labels in one-versus-one duels', () => {
    assert.equal(describeBattle(battle({ format: 'duel' }), 'open', 1000).seats[0]?.teamName, null);
    assert.equal(describeBattle(battle({ format: 'duel' }), 'open', 1000).seats[1]?.teamName, null);
  });

  test('revealed answers say in words which option is correct and which was mine', () => {
    const revealed = battle({
      status: 'playing',
      round: round({ revealed: true, correctChoiceId: 'c-a', myChoiceId: 'c-a' }),
    });
    const screen = describeBattle(revealed, 'open', null);
    assert.equal(
      screen.choices.find((choice) => choice.id === 'c-a')?.note,
      'Правильно: ваша відповідь',
    );
    assert.equal(screen.choices.find((choice) => choice.id === 'c-b')?.note, null);

    const wrong = battle({
      status: 'playing',
      round: round({ revealed: true, correctChoiceId: 'c-a', myChoiceId: 'c-b' }),
    });
    const wrongScreen = describeBattle(wrong, 'open', null);
    assert.equal(
      wrongScreen.choices.find((choice) => choice.id === 'c-a')?.note,
      'Правильна відповідь',
    );
    assert.equal(
      wrongScreen.choices.find((choice) => choice.id === 'c-b')?.note,
      'Ваша відповідь: неправильно',
    );
  });

  test('after my pick the other options are dimmed, not drawn as open', () => {
    const picked = battle({ status: 'playing', round: round({ myChoiceId: 'c-b' }) });
    const screen = describeBattle(picked, 'open', 3000);
    assert.equal(screen.choices.find((choice) => choice.id === 'c-a')?.state, 'locked');
    assert.equal(screen.choices.find((choice) => choice.id === 'c-b')?.note, 'Ваш вибір');
  });
});

test('a private hint disables only the excluded option while the clock is running', () => {
  const match = battle({ status: 'playing', round: round({ excludedChoiceId: 'c-b' }) });
  const screen = describeBattle(match, 'open', 4000);
  assert.equal(screen.choices.filter((choice) => !choice.disabled).length, 3);
  assert.equal(screen.choices[1].state, 'locked');
  assert.equal(screen.choices[1].note, 'Виключено підказкою');
  assert.equal(screen.canAnswer, true);
});
