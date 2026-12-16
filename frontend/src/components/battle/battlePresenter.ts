// Pure view model for the battle screens. It reads server views and decides what to show and which actions are
// allowed. It never computes scores, never reveals answers, and never talks to the socket.

import { WORLD_MAP } from '../../data/topics';
import type {
  BattleCancelReason,
  BattleChoice,
  BattleFormat,
  BattleQueue,
  BattleSeat,
  BattleTeam,
  BattleTeamId,
  BattleView,
  DuelTopic,
} from '../../types/battle';
import type { ModeDifficulty } from '../../types/curriculum';

export type ConnectionState = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';

export type BattleTone = 'neutral' | 'live' | 'success' | 'danger';

export type ChoiceState = 'open' | 'picked' | 'correct' | 'wrong' | 'locked';

export interface ChoiceModel {
  id: string;
  label: string;
  state: ChoiceState;
  disabled: boolean;
  /** Plain-text meaning of the state ("your answer", "correct answer"), so colour is never the only cue. */
  note: string | null;
}

export interface SeatModel {
  key: string;
  name: string;
  teamId: BattleTeamId;
  /** Team name in a two-versus-two battle; null in a duel, where teams are one seat each. */
  teamName: string | null;
  tierName: string;
  ratingPoints: number;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  isYou: boolean;
  score: number;
}

export interface BattleScreen {
  tone: BattleTone;
  title: string;
  subtitle: string;
  seats: SeatModel[];
  teams: BattleTeam[];
  stem: string | null;
  roundLabel: string | null;
  choices: ChoiceModel[];
  canAnswer: boolean;
  /** Whole seconds left in the open round or the settlement window; null when nothing is timed. */
  timerSeconds: number | null;
  resultLine: string | null;
  ratingLine: string | null;
  canToggleReady: boolean;
  readyLabel: string;
  canSwitchTeam: boolean;
  canRetry: boolean;
  canLeave: boolean;
  leaveLabel: string;
}

export interface RatingTier {
  key: string;
  name: string;
}

// Mirrors RATING_TIERS in api/src/team/constants.py. Used only to label a player's own rating before a battle.
const RATING_TIERS: Array<{ minPoints: number; key: string; name: string }> = [
  { minPoints: 1250, key: 'master', name: 'Майстер' },
  { minPoints: 1100, key: 'expert', name: 'Експерт' },
  { minPoints: 1000, key: 'scholar', name: 'Знавець' },
  { minPoints: 0, key: 'novice', name: 'Новачок' },
];

export function ratingTier(points: number): RatingTier {
  const tier = RATING_TIERS.find((candidate) => points >= candidate.minPoints) ?? RATING_TIERS[3];
  return { key: tier.key, name: tier.name };
}

export const FORMAT_LABELS: Record<BattleFormat, string> = {
  duel: '1 на 1',
  team2v2: 'Команди 2 на 2',
};

export const DUEL_TOPICS_ORDER: DuelTopic[] = [
  'all',
  'math',
  'physics',
  'algebra',
  'geometry',
  'mechanics',
  'thermo_electro',
];

export const DUEL_TOPIC_META: Record<
  DuelTopic,
  { label: string; shortLabel: string; weight: number }
> = {
  all: { label: 'Повний курс (мікс)', shortLabel: 'Повний курс', weight: 1.0 },
  math: { label: 'Уся математика', shortLabel: 'Математика', weight: 0.85 },
  physics: { label: 'Уся фізика', shortLabel: 'Фізика', weight: 0.85 },
  algebra: { label: 'Алгебра та аналіз', shortLabel: 'Алгебра', weight: 0.65 },
  geometry: { label: 'Геометрія та тригонометрія', shortLabel: 'Геометрія', weight: 0.65 },
  mechanics: { label: 'Механіка', shortLabel: 'Механіка', weight: 0.65 },
  thermo_electro: { label: 'Термодинаміка й Електрика', shortLabel: 'Термо / Електро', weight: 0.65 },
};

export const DIFFICULTY_META: Record<
  ModeDifficulty,
  { label: string; roundSec: number; weight: number }
> = {
  easy: { label: 'Легка', roundSec: 20, weight: 0.8 },
  medium: { label: 'Середня', roundSec: 15, weight: 1.0 },
  hard: { label: 'Складна', roundSec: 10, weight: 1.15 },
};

export function effectiveEloPct(topic: DuelTopic, difficulty: ModeDifficulty): number {
  return Math.round(DUEL_TOPIC_META[topic].weight * DIFFICULTY_META[difficulty].weight * 100);
}

const CANCEL_TEXT: Record<BattleCancelReason, string> = {
  player_left: 'Хтось вийшов з матчу. Результат не зараховано до рейтингу.',
  disconnected: 'Гравець не повернувся вчасно. Результат не зараховано до рейтингу.',
  lost: 'Матч більше не активний на сервері. Результат не зараховано до рейтингу.',
  not_ready: 'Не всі гравці були готові вчасно.',
  expired: 'Час очікування минув.',
  settle_expired: 'Результат так і не вдалося зберегти. Матч не зараховано до рейтингу.',
};

export function cancelReasonText(reason: BattleCancelReason | null): string {
  return reason ? CANCEL_TEXT[reason] : 'Матч скасовано.';
}

export function describeQueue(queue: BattleQueue, remainingMs: number): { title: string; subtitle: string } {
  const modeName = queue.mode ? WORLD_MAP[queue.mode]?.name : undefined;
  const topicName = queue.topic ? DUEL_TOPIC_META[queue.topic]?.shortLabel : undefined;
  const diffName = queue.difficulty ? DIFFICULTY_META[queue.difficulty]?.label : undefined;
  const details = [modeName, topicName, diffName, FORMAT_LABELS[queue.format]].filter(Boolean).join(' · ');
  return {
    title: `Шукаємо суперника: ${details}`,
    subtitle: `Пошук триватиме ще ${secondsOf(remainingMs)} с. Можна скасувати в будь-який момент.`,
  };
}

export function describeBattle(
  battle: BattleView,
  connection: ConnectionState,
  remainingMs: number | null,
): BattleScreen {
  const you = battle.youSeatIndex !== null ? battle.seats[battle.youSeatIndex] : undefined;
  const teamNames = new Map(battle.teams.map((team) => [team.id, team.name]));
  const seats = battle.seats.map((seat) =>
    seatModel(seat, battle.format === 'team2v2' ? (teamNames.get(seat.teamId) ?? null) : null),
  );
  const choices = choiceModels(battle, connection, remainingMs);
  const base = {
    seats,
    teams: battle.teams,
    stem: null as string | null,
    roundLabel: null as string | null,
    choices,
    canAnswer: choices.some((choice) => !choice.disabled),
    timerSeconds: null as number | null,
    resultLine: null as string | null,
    ratingLine: null as string | null,
    canToggleReady: battle.status === 'waiting' && you !== undefined && connection === 'open',
    readyLabel: you?.ready ? 'Скасувати готовність' : 'Я готовий',
    canSwitchTeam:
      battle.status === 'waiting' &&
      battle.format === 'team2v2' &&
      you !== undefined &&
      connection === 'open' &&
      hasFreeSeatOnOtherTeam(battle, you.teamId),
    canRetry: battle.status === 'failed' && battle.settleRetryable && connection === 'open',
    canLeave: battle.status !== 'settling',
    leaveLabel: leaveLabel(battle.status),
  };
  const offline = connection !== 'open' ? reconnectingPrefix(connection) : '';

  switch (battle.status) {
    case 'waiting':
      return {
        ...base,
        tone: 'neutral',
        title: 'Кімната очікує гравців',
        subtitle: `${offline}${waitingSubtitle(battle)}`,
        timerSeconds: remainingMs === null || battle.seats.some((seat) => !seat.connected)
          ? null
          : secondsOf(remainingMs),
      };
    case 'playing': {
      const round = battle.round;
      if (connection !== 'open') {
        // No answer prompt without a live socket: a tap could not reach the server, so none is drawn.
        return {
          ...base,
          tone: connection === 'closed' ? 'danger' : 'live',
          title: connection === 'closed' ? 'Зв’язок із сервером розірвано' : 'Перепідключення…',
          subtitle:
            connection === 'closed'
              ? 'Відповідь не приймається. Вийдіть з матчу, щоб повернутися до лобі.'
              : 'Відповідь не приймається, поки немає зв’язку.',
          choices: [],
          canAnswer: false,
          timerSeconds: null,
        };
      }
      return {
        ...base,
        tone: 'live',
        title: round ? `Питання ${round.index + 1} з ${round.total}` : 'Матч триває',
        subtitle: roundSubtitle(battle, remainingMs),
        stem: round?.stem ?? null,
        roundLabel: round ? `Питання ${round.index + 1} з ${round.total}` : null,
        timerSeconds: remainingMs === null ? null : secondsOf(remainingMs),
      };
    }
    case 'settling':
      return {
        ...base,
        tone: 'live',
        title: 'Зберігаємо результат',
        subtitle: `${offline}Рейтинг оновлюється на сервері. Почекайте кілька секунд.`,
      };
    case 'failed':
      return {
        ...base,
        tone: 'danger',
        title: 'Не вдалося зберегти результат',
        subtitle: battle.settleRetryable
          ? `${offline}Матч ще не зараховано до рейтингу. Спробуйте зберегти ще раз.`
          : 'Матч не зараховано до рейтингу.',
        timerSeconds: remainingMs === null ? null : secondsOf(remainingMs),
      };
    case 'finished': {
      const outcome = finishedOutcome(battle, you?.seatIndex ?? null);
      return {
        ...base,
        tone: outcome.tone,
        title: outcome.title,
        subtitle: 'Матч завершено і збережено в рейтингу.',
        resultLine: outcome.line,
        ratingLine: outcome.ratingLine,
      };
    }
    case 'cancelled':
      return {
        ...base,
        tone: 'danger',
        title: 'Матч скасовано',
        subtitle: cancelReasonText(battle.cancelReason),
      };
  }
}

export function canSubmitAnswer(battle: BattleView, connection: ConnectionState, remainingMs: number | null): boolean {
  return choiceModels(battle, connection, remainingMs).some((choice) => !choice.disabled);
}

function seatModel(seat: BattleSeat, teamName: string | null): SeatModel {
  return {
    key: `seat-${seat.seatIndex}`,
    name: seat.isYou ? `${seat.callsign} (ви)` : seat.callsign,
    teamId: seat.teamId,
    teamName,
    tierName: seat.tierName,
    ratingPoints: seat.ratingPoints,
    ready: seat.ready,
    connected: seat.connected,
    isHost: seat.isHost,
    isYou: seat.isYou,
    score: seat.score,
  };
}

/** Seats per team in the two-versus-two format; a team with no free seat cannot take a switch. */
const TEAM2V2_SEATS_PER_TEAM = 2;

function hasFreeSeatOnOtherTeam(battle: BattleView, myTeam: BattleTeamId): boolean {
  const other = battle.teams.find((team) => team.id === otherTeam(myTeam));
  return other !== undefined && other.seatCount < TEAM2V2_SEATS_PER_TEAM;
}

function choiceModels(
  battle: BattleView,
  connection: ConnectionState,
  remainingMs: number | null,
): ChoiceModel[] {
  const round = battle.round;
  if (battle.status !== 'playing' || !round) return [];
  const open = !round.revealed && round.myChoiceId === null && connection === 'open' && (remainingMs ?? 1) > 0;
  return round.choices.map((choice: BattleChoice) => {
    const mine = choice.id === round.myChoiceId;
    let state: ChoiceState = 'open';
    let note: string | null = null;
    if (round.revealed) {
      if (choice.id === round.correctChoiceId) {
        state = 'correct';
        note = mine ? 'Правильно: ваша відповідь' : 'Правильна відповідь';
      } else if (mine) {
        state = 'wrong';
        note = 'Ваша відповідь: неправильно';
      } else {
        state = 'locked';
      }
    } else if (mine) {
      state = 'picked';
      note = 'Ваш вибір';
    } else if (!open) {
      state = 'locked'; // answered or out of time: the remaining options are shown dimmed, not as open
    }
    const disabled = state !== 'open' || !open;
    return { id: choice.id, label: choice.label, state, disabled, note };
  });
}

function roundSubtitle(battle: BattleView, remainingMs: number | null): string {
  const round = battle.round;
  if (!round) return '';
  if (round.revealed) return 'Правильну відповідь показано. Наступне питання скоро.';
  if (round.myChoiceId !== null) return 'Відповідь прийнято. Чекаємо суперника.';
  return remainingMs === null || remainingMs > 0 ? 'Оберіть відповідь. Один дотик — і відповідь прийнято.' : 'Час минув.';
}

function waitingSubtitle(battle: BattleView): string {
  if (battle.seats.some((seat) => !seat.connected)) {
    return battle.origin === 'queue'
      ? 'Чекаємо на перепідключення. Якщо гравець не повернеться протягом 20 с після втрати зв’язку, матч буде скасовано.'
      : 'Чекаємо на перепідключення. Якщо гравець не повернеться протягом 20 с після втрати зв’язку, його місце звільниться.';
  }
  const seats = battle.seats.length;
  const needed = battle.format === 'team2v2' ? 4 : 2;
  if (seats < needed) return `Гравців ${seats} з ${needed}. Чекаємо на решту.`;
  const ready = battle.seats.filter((seat) => seat.ready).length;
  if (ready < seats) return `Готові ${ready} з ${seats}. Матч стартує, коли всі позначать готовність.`;
  return 'Усі готові. Стартуємо.';
}

function finishedOutcome(
  battle: BattleView,
  youSeatIndex: number | null,
): { tone: BattleTone; title: string; line: string; ratingLine: string | null } {
  const result = battle.result;
  if (!result) return { tone: 'neutral', title: 'Матч завершено', line: '', ratingLine: null };
  const mine = youSeatIndex === null ? undefined : result.seats.find((seat) => seat.seatIndex === youSeatIndex);
  const winnerName = battle.teams.find((team) => team.id === result.winnerTeamId)?.name;
  const ratingLine = mine
    ? `Рейтинг: ${signed(mine.ratingDelta)} → ${mine.ratingAfter}`
    : null;
  if (result.winnerTeamId === null) {
    return { tone: 'neutral', title: 'Нічия', line: 'Обидві команди набрали однаково очок.', ratingLine };
  }
  if (mine === undefined) {
    return {
      tone: 'neutral',
      title: `Перемогла ${winnerName ?? 'команда'}`,
      line: 'Результат збережено.',
      ratingLine: null,
    };
  }
  if (mine.teamId === result.winnerTeamId) {
    return { tone: 'success', title: 'Перемога!', line: `${winnerName ?? 'Ваша команда'} лідирує.`, ratingLine };
  }
  return { tone: 'danger', title: 'Поразка', line: `Перемогла ${winnerName ?? 'інша команда'}.`, ratingLine };
}

function leaveLabel(status: BattleView['status']): string {
  switch (status) {
    case 'waiting':
      return 'Покинути кімнату';
    case 'playing':
    case 'failed':
      return 'Вийти без рейтингу';
    default:
      return 'Назад до лобі';
  }
}

function reconnectingPrefix(connection: ConnectionState): string {
  return connection === 'closed' ? 'Немає зв’язку. ' : 'Перепідключення… ';
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

function secondsOf(ms: number): number {
  return Math.max(0, Math.ceil(ms / 1000));
}

/** Lobby helper: the other team in a two-team battle. */
export function otherTeam(team: BattleTeamId): BattleTeamId {
  return team === 'alpha' ? 'omega' : 'alpha';
}

/**
 * Milliseconds left on the one deadline that matters now: the open round, the waiting room, or the failed
 * settlement window. `elapsedMs` is client time since the frame arrived. Null when nothing is timed.
 */
export function remainingFor(battle: BattleView, elapsedMs: number): number | null {
  if (battle.status === 'playing') {
    const round = battle.round;
    return round && !round.revealed ? round.deadlineInMs - elapsedMs : null;
  }
  return battle.deadlineInMs === null ? null : battle.deadlineInMs - elapsedMs;
}

export function remainingForQueue(queue: BattleQueue, elapsedMs: number): number {
  return queue.expiresInMs - elapsedMs;
}
