import { useState } from 'react';
import { LogIn } from 'lucide-react';
import type { BattleActions, QueueNotice } from '../hooks/useBattleSocket';
import type { BattleFormat, BattleQueue } from '../types/battle';
import type { PlayerProfile } from '../types/curriculum';
import { useElapsed } from './battle/BattleView';
import {
  describeQueue,
  FORMAT_LABELS,
  ratingTier,
  remainingForQueue,
  type ConnectionState,
} from './battle/battlePresenter';

interface TeamLobbyViewProps {
  profile: PlayerProfile;
  connection: ConnectionState;
  queue: BattleQueue | null;
  queueNotice: QueueNotice | null;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
  onSignIn: () => void;
}

const FORMATS: BattleFormat[] = ['duel', 'team2v2'];
const ROOM_CODE_MAX = 8;
const QUEUE_NOTICE_TEXT: Record<QueueNotice, string> = {
  expired: 'Пошук завершився без суперника. Спробуйте ще раз.',
  interrupted: 'Пошук перервано: зв’язок із сервером втрачено. Почніть пошук знову.',
};

/** Entry point for online battles: pick a format, then find a stranger, open a friend room, or join by code. */
export function TeamLobbyView({
  profile,
  connection,
  queue,
  queueNotice,
  syncedAt,
  error,
  actions,
  onSignIn,
}: TeamLobbyViewProps) {
  const [format, setFormat] = useState<BattleFormat>('duel');
  const [code, setCode] = useState('');
  const elapsed = useElapsed(syncedAt);
  const live = connection === 'open';

  if (!profile.isAuthenticated) {
    return (
      <section aria-labelledby="battle-lobby-title" className="ui-sheet mx-auto w-full max-w-2xl">
        <h2 id="battle-lobby-title" className="ui-title text-2xl sm:text-4xl">
          Онлайн-дуелі
        </h2>
        <p className="mt-3 text-ink-2">
          Дуелі й командні битви з гравцями з усієї країни доступні лише для облікового запису: так ми зберігаємо
          рейтинг. Локальне навчання працює й без входу.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="ui-btn ui-btn-primary mt-6"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Увійти
        </button>
      </section>
    );
  }

  const tier = ratingTier(profile.onlineRatingPoints);
  const searching = queue !== null;

  return (
    <section aria-labelledby="battle-lobby-title" className="ui-sheet mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header>
        <h2 id="battle-lobby-title" className="ui-title text-2xl sm:text-4xl">
          Онлайн-дуелі
        </h2>
        <p className="mt-1 text-sm text-ink-2" aria-live="polite">
          Ваш рейтинг: <span className="font-mono">{profile.onlineRatingPoints}</span> · {tier.name}
        </p>
      </header>

      {queueNotice !== null && !searching && (
        <p role="status" className="ui-notice p-3 text-sm">
          {QUEUE_NOTICE_TEXT[queueNotice]}
        </p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-ink-2">Формат</legend>
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((option) => (
            <label
              key={option}
              className={`flex min-h-11 cursor-pointer items-center justify-center border-2 px-4 py-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-amber-600 has-focus-visible:ring-offset-2 ${
                format === option ? 'border-accent bg-sheet-2 font-semibold' : 'border-line bg-sheet'
              }`}
            >
              <input
                type="radio"
                name="battle-format"
                value={option}
                checked={format === option}
                onChange={() => setFormat(option)}
                disabled={searching}
                className="sr-only"
              />
              {FORMAT_LABELS[option]}
            </label>
          ))}
        </div>
      </fieldset>

      {searching ? (
        <div className="ui-panel flex flex-col gap-3 p-5">
          <p role="status" className="font-medium text-ink">
            {describeQueue(queue, remainingForQueue(queue, elapsed)).title}
          </p>
          <p className="text-sm text-ink-2">
            {describeQueue(queue, remainingForQueue(queue, elapsed)).subtitle}
          </p>
          <button
            type="button"
            onClick={() => actions.queueLeave()}
            className="ui-btn ui-btn-secondary self-start"
          >
            Скасувати пошук
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={!live}
            onClick={() => actions.queueJoin(format)}
            className="ui-btn ui-btn-primary min-h-14 flex-col !items-start"
          >
            <span className="block font-semibold">Знайти суперника</span>
            <span className="block text-sm text-on-accent">Випадковий суперник із черги</span>
          </button>
          <button
            type="button"
            disabled={!live}
            onClick={() => actions.createRoom(format)}
            className="ui-btn ui-btn-secondary min-h-14 flex-col !items-start"
          >
            <span className="block font-semibold text-ink">Створити кімнату</span>
            <span className="block text-sm text-ink-2">Надішліть код другу</span>
          </button>
        </div>
      )}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = code.trim();
          if (trimmed && live) actions.joinRoom(trimmed);
        }}
      >
        <label className="flex-1">
          <span className="mb-1 block text-sm text-ink-2">Код кімнати від друга</span>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, ROOM_CODE_MAX))}
            maxLength={ROOM_CODE_MAX}
            autoComplete="off"
            spellCheck={false}
            className="min-h-11 w-full border border-line bg-sheet px-4 font-mono tracking-widest uppercase"
          />
        </label>
        <button
          type="submit"
          disabled={!live || code.trim() === ''}
          className="ui-btn ui-btn-secondary self-end"
        >
          Приєднатися
        </button>
      </form>

      {connection !== 'open' && (
        <p role="status" className="text-sm text-ink-2">
          {connection === 'closed'
            ? 'Немає зв’язку з сервером. Оновіть сторінку, щоб знову підключитися.'
            : 'Підключаємося до сервера…'}
        </p>
      )}
      {error && (
        <p role="alert" className="ui-alert p-3 text-sm">
          {error}
        </p>
      )}
    </section>
  );
}
