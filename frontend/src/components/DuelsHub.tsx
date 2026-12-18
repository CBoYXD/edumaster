import React, { useState } from 'react';
import { BookOpen, Check, Compass, Gauge, LogIn, Shield } from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP } from '../data/topics';
import type { BattleActions, QueueNotice } from '../hooks/useBattleSocket';
import type { BattleQueue, DuelTopic } from '../types/battle';
import {
  MODE_DIFFICULTIES,
  type ModeDifficulty,
  type PlayerProfile,
  type WorldMode,
} from '../types/curriculum';
import { useElapsed } from './battle/BattleView';
import {
  describeQueue,
  DIFFICULTY_META,
  DUEL_TOPIC_META,
  DUEL_TOPICS_ORDER,
  effectiveEloPct,
  ratingTier,
  remainingForQueue,
  type ConnectionState,
} from './battle/battlePresenter';
import { ModeIcon } from './ModeIcon';

interface DuelsHubProps {
  selectedWorld: WorldMode;
  onSelectWorld: (world: WorldMode) => void;
  onOpenTutorial: (world: WorldMode) => void;
  profile: PlayerProfile;
  connection: ConnectionState;
  queue: BattleQueue | null;
  queueNotice: QueueNotice | null;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
  onSignIn: () => void;
}

const ROOM_CODE_MAX = 6;
const QUEUE_NOTICE_TEXT: Record<QueueNotice, string> = {
  expired: 'Пошук завершився без суперника. Спробуйте ще раз.',
  interrupted: 'Пошук перервано: зв’язок із сервером втрачено. Почніть пошук знову.',
};

export const DuelsHub: React.FC<DuelsHubProps> = ({
  selectedWorld,
  onSelectWorld,
  onOpenTutorial,
  profile,
  connection,
  queue,
  queueNotice,
  syncedAt,
  error,
  actions,
  onSignIn,
}) => {
  const [topic, setTopic] = useState<DuelTopic>('all');
  const [difficulty, setDifficulty] = useState<ModeDifficulty>('medium');
  const [code, setCode] = useState('');
  const elapsed = useElapsed(syncedAt);

  const activeWorld = WORLD_MAP[selectedWorld];
  const live = connection === 'open';
  const searching = queue !== null;
  const tier = ratingTier(profile.onlineRatingPoints);
  const eloPct = effectiveEloPct(topic, difficulty);

  return (
    <main className="ui-sheet space-y-8">
      <header className="flex flex-col gap-4 border-b border-hair pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="ui-title ui-page-title">
            Онлайн-дуелі{' '}
            <span className="text-[0.7em] font-medium text-ink-2">1&nbsp;на&nbsp;1</span>
          </h1>
          <p className="ui-intro mt-2">
            Вісім запитань на швидкість і точність. Оберіть режим, тему та складність.
          </p>
        </div>

        <div className="shrink-0">
          {profile.isAuthenticated ? (
            <div className="flex flex-col items-start md:items-end">
              <span className="ui-label">Ваш ELO</span>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="text-2xl font-semibold text-mark tabular-nums">
                  {profile.onlineRatingPoints}
                </span>
                <span className="text-sm font-medium text-ink-2">{tier.name}</span>
              </div>
            </div>
          ) : (
            <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Увійти для дуелей
            </button>
          )}
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section aria-labelledby="duels-mode-heading">
            <h2 id="duels-mode-heading" className="ui-heading text-xl">
              Режим гри
            </h2>

            <ul className="ui-mode-grid mt-3">
              {WORLD_CONFIGS.map((world) => {
                const isSelected = world.id === selectedWorld;
                return (
                  <li key={world.id} style={{ '--c': world.accentHex } as React.CSSProperties}>
                    <button
                      type="button"
                      data-testid={`world-card-${world.id}`}
                      aria-pressed={isSelected}
                      onClick={() => onSelectWorld(world.id)}
                      className="ui-mode-card"
                      disabled={searching}
                    >
                      <ModeIcon mode={world.id} />
                      <span className="ui-mode-copy">
                        <span className="ui-heading block text-base sm:text-lg">{world.name}</span>
                        <span className="mt-0.5 block text-sm text-pretty text-ink-2">
                          {world.mechanicPrimary}
                        </span>
                      </span>
                      <span className="ui-mode-check" aria-hidden="true">
                        <Check className="h-full w-full" strokeWidth={2.75} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="duels-launch-heading" className="border-t border-hair pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: activeWorld.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="ui-label">{activeWorld.subtitle}</span>
                </div>
                <h2 id="duels-launch-heading" className="ui-heading mt-1 text-2xl text-ink">
                  {activeWorld.name}
                </h2>
              </div>

              <button
                type="button"
                data-testid="open-tutorial-btn"
                onClick={() => onOpenTutorial(selectedWorld)}
                className="ui-btn ui-btn-secondary text-sm"
              >
                <Compass className="h-3.5 w-3.5 text-mark" aria-hidden="true" />
                Спробувати режим
              </button>
            </div>

            <p className="ui-intro mt-2">{activeWorld.tagline}</p>

            <dl className="mt-4 grid gap-4 border-t border-hair pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="ui-label">Основна дія</dt>
                <dd className="mt-1">{activeWorld.mechanicPrimary}</dd>
              </div>
              <div>
                <dt className="ui-label">Додатково</dt>
                <dd className="mt-1">{activeWorld.mechanicSecondary}</dd>
              </div>
            </dl>
          </section>
        </div>

        <aside className="ui-panel @container min-w-0 space-y-5 p-4 text-sm sm:p-5 lg:sticky lg:top-20 lg:col-span-5">
          {queueNotice !== null && !searching && (
            <p role="status" className="ui-notice p-3 text-ink-2">
              {QUEUE_NOTICE_TEXT[queueNotice]}
            </p>
          )}

          <fieldset>
            <legend className="ui-heading mb-2.5 flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-ink-2" aria-hidden="true" />
              Тематика питань
            </legend>
            <div className="flex flex-wrap gap-2">
              {DUEL_TOPICS_ORDER.map((t) => {
                const meta = DUEL_TOPIC_META[t];
                const active = topic === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={searching}
                    data-testid={`duel-topic-${t}`}
                    aria-pressed={active}
                    onClick={() => setTopic(t)}
                    className="ui-choice px-2.5"
                  >
                    <span>{meta.shortLabel}</span>
                    <span className="ui-choice-detail">{Math.round(meta.weight * 100)}%</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="ui-heading mb-2.5 flex items-center gap-2 text-base">
              <Gauge className="h-4 w-4 text-ink-2" aria-hidden="true" />
              Складність раунду
            </legend>
            <div className="ui-segment-track grid @min-[15rem]:grid-cols-3">
              {MODE_DIFFICULTIES.map((diff) => {
                const meta = DIFFICULTY_META[diff];
                return (
                  <button
                    key={diff}
                    type="button"
                    disabled={searching}
                    data-testid={`duel-diff-${diff}`}
                    aria-pressed={difficulty === diff}
                    onClick={() => setDifficulty(diff)}
                    className="ui-choice justify-between @min-[15rem]:flex-col @min-[15rem]:gap-0.5 @min-[15rem]:px-0.5 @min-[15rem]:py-2"
                  >
                    <span>{meta.label}</span>
                    <span className="ui-choice-detail">
                      {meta.roundSec}&nbsp;с · {Math.round(meta.weight * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div data-testid="elo-multiplier-badge" className="space-y-1 border-t border-hair pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="ui-heading flex items-center gap-2 text-base">
                <Shield className="h-4 w-4 shrink-0 text-mark" aria-hidden="true" />
                Множник ELO
              </span>
              <strong className="text-lg font-semibold text-mark">{eloPct}%</strong>
            </div>
            <p className="text-pretty text-ink-2">
              {topic === 'all'
                ? 'Повний курс дає 100% приріст ELO з урахуванням сили суперника.'
                : 'Вузька тема має меншу вагу ELO і м’яке обмеження росту після 1400.'}
            </p>
          </div>

          {/* Matchmaking & Room Actions */}
          <div className="border-t border-hair pt-4">
            {!profile.isAuthenticated ? (
              <div className="space-y-3">
                <div>
                  <p className="ui-heading text-base">Онлайн-дуелі доступні після входу</p>
                  <p className="mt-1 text-pretty text-ink-2">
                    Увійдіть в акаунт, щоб шукати суперників або створювати кімнати для друзів. Без
                    входу доступний інтерактивний туторіал режимів.
                  </p>
                </div>
                <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold w-full">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Увійти для дуелей
                </button>
              </div>
            ) : searching ? (
              <div className="space-y-3 rounded-lg border border-hair bg-well p-4">
                <p role="status" className="ui-heading text-base">
                  {describeQueue(queue, remainingForQueue(queue, elapsed)).title}
                </p>
                <p className="text-ink-2">
                  {describeQueue(queue, remainingForQueue(queue, elapsed)).subtitle}
                </p>
                <button
                  type="button"
                  onClick={() => actions.queueLeave()}
                  className="ui-btn ui-btn-secondary w-full"
                >
                  Скасувати пошук
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!live}
                  onClick={() => actions.queueJoin('duel', selectedWorld, topic, difficulty)}
                  className="ui-btn ui-btn-gold w-full !min-h-12 flex-col !gap-0.5"
                >
                  <span>Знайти суперника</span>
                  <span className="text-xs font-medium text-balance">
                    {activeWorld.name} · {DUEL_TOPIC_META[topic].shortLabel} · ELO&nbsp;{eloPct}%
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!live}
                  onClick={() => actions.createRoom('duel', selectedWorld, topic, difficulty)}
                  className="ui-btn ui-btn-secondary w-full"
                >
                  Створити кімнату
                </button>

                <form
                  className="flex flex-col gap-2 border-t border-hair pt-3 sm:flex-row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const trimmed = code.trim();
                    if (trimmed.length === ROOM_CODE_MAX && live) actions.joinRoom(trimmed);
                  }}
                >
                  <label className="flex-1">
                    <span className="ui-label mb-1 block">Код кімнати від друга</span>
                    <input
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.toUpperCase().slice(0, ROOM_CODE_MAX))
                      }
                      maxLength={ROOM_CODE_MAX}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="AB2CDE"
                      className="ui-input font-mono tracking-widest uppercase"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!live || code.trim().length !== ROOM_CODE_MAX}
                    className="ui-btn ui-btn-secondary self-end"
                  >
                    Приєднатися
                  </button>
                </form>
              </div>
            )}

            {profile.isAuthenticated && connection !== 'open' && (
              <p role="status" className="mt-3 text-xs text-ink-3">
                {connection === 'closed'
                  ? 'Немає зв’язку з сервером. Оновіть сторінку, щоб знову підключитися.'
                  : 'Підключаємося до сервера…'}
              </p>
            )}
            {error && (
              <p role="alert" className="ui-alert mt-3 p-3 text-xs font-medium">
                {error}
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
};
