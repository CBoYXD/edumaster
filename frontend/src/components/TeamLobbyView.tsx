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
      <section aria-labelledby="battle-lobby-title" className="mx-auto w-full max-w-2xl px-4 py-10">
        <h2 id="battle-lobby-title" className="text-2xl font-semibold text-stone-900">
          Онлайн-дуелі
        </h2>
        <p className="mt-3 text-stone-700">
          Дуелі й командні битви з гравцями з усієї країни доступні лише для облікового запису: так ми зберігаємо
          рейтинг. Локальне навчання працює й без входу.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-stone-900 px-5 py-2 text-white"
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
    <section aria-labelledby="battle-lobby-title" className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <header>
        <h2 id="battle-lobby-title" className="text-2xl font-semibold text-stone-900">
          Онлайн-дуелі
        </h2>
        <p className="mt-1 text-sm text-stone-600" aria-live="polite">
          Ваш рейтинг: <span className="font-mono">{profile.onlineRatingPoints}</span> · {tier.name}
        </p>
      </header>

      {queueNotice !== null && !searching && (
        <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-stone-800">
          {QUEUE_NOTICE_TEXT[queueNotice]}
        </p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-stone-700">Формат</legend>
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((option) => (
            <label
              key={option}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-2 px-4 py-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-amber-600 has-focus-visible:ring-offset-2 ${
                format === option ? 'border-amber-500 bg-amber-50 font-semibold' : 'border-stone-200 bg-white'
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
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5">
          <p role="status" className="font-medium text-stone-900">
            {describeQueue(queue, remainingForQueue(queue, elapsed)).title}
          </p>
          <p className="text-sm text-stone-600">
            {describeQueue(queue, remainingForQueue(queue, elapsed)).subtitle}
          </p>
          <button
            type="button"
            onClick={() => actions.queueLeave()}
            className="min-h-11 self-start rounded-xl border border-stone-300 bg-white px-5 py-2 text-stone-800"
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
            className="min-h-14 rounded-2xl bg-stone-900 px-5 py-3 text-left text-white disabled:opacity-50"
          >
            <span className="block font-semibold">Знайти суперника</span>
            <span className="block text-sm text-stone-300">Випадковий суперник із черги</span>
          </button>
          <button
            type="button"
            disabled={!live}
            onClick={() => actions.createRoom(format)}
            className="min-h-14 rounded-2xl border-2 border-stone-300 bg-white px-5 py-3 text-left disabled:opacity-50"
          >
            <span className="block font-semibold text-stone-900">Створити кімнату</span>
            <span className="block text-sm text-stone-600">Надішліть код другу</span>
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
          <span className="mb-1 block text-sm text-stone-700">Код кімнати від друга</span>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, ROOM_CODE_MAX))}
            maxLength={ROOM_CODE_MAX}
            autoComplete="off"
            spellCheck={false}
            className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-4 font-mono tracking-widest uppercase"
          />
        </label>
        <button
          type="submit"
          disabled={!live || code.trim() === ''}
          className="min-h-11 self-end rounded-xl border border-stone-300 bg-white px-5 py-2 text-stone-800 disabled:opacity-50"
        >
          Приєднатися
        </button>
      </form>

      {connection !== 'open' && (
        <p role="status" className="text-sm text-stone-600">
          {connection === 'closed'
            ? 'Немає зв’язку з сервером. Оновіть сторінку, щоб знову підключитися.'
            : 'Підключаємося до сервера…'}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}
    </section>
  );
}
