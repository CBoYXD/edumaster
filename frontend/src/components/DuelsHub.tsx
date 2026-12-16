import React, { useState } from 'react';
import { BookOpen, Check, Compass, FlaskConical, Gauge, LogIn, Shield, Swords, Users } from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP } from '../data/topics';
import type { BattleActions, QueueNotice } from '../hooks/useBattleSocket';
import type { BattleFormat, BattleQueue, DuelTopic } from '../types/battle';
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
  FORMAT_LABELS,
  ratingTier,
  remainingForQueue,
  type ConnectionState,
} from './battle/battlePresenter';
import { WorldArt } from './worldArt';

interface DuelsHubProps {
  selectedWorld: WorldMode;
  onSelectWorld: (world: WorldMode) => void;
  onStartSandbox: (world: WorldMode, difficulty: ModeDifficulty) => void;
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

const FORMATS: BattleFormat[] = ['duel', 'team2v2'];
const ROOM_CODE_MAX = 8;
const QUEUE_NOTICE_TEXT: Record<QueueNotice, string> = {
  expired: 'Пошук завершився без суперника. Спробуйте ще раз.',
  interrupted: 'Пошук перервано: зв’язок із сервером втрачено. Почніть пошук знову.',
};

/** Unified Duels hub: pick mode (Classic Kahoot or 3D), topic, difficulty (with weighted Elo), and format. */
export const DuelsHub: React.FC<DuelsHubProps> = ({
  selectedWorld,
  onSelectWorld,
  onStartSandbox,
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
  const [format, setFormat] = useState<BattleFormat>('duel');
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
    <main className="ui-sheet space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-hair pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="ui-label flex items-center gap-1.5 !text-mark">
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            Змагальна арена · 1 на 1 або 2 на 2
          </span>
          <h1 className="ui-title mt-1 text-2xl sm:text-3xl lg:text-4xl">Дуелі в режимах</h1>
          <p className="mt-1 max-w-[66ch] text-sm text-ink-2">
            Формули в усіх режимах однакові, але кожен режим має свою механіку та складність.
            Можна змагатися по обраній темі з чесним зваженим ELO-рейтингом.
          </p>
        </div>

        <div className="shrink-0">
          {profile.isAuthenticated ? (
            <div className="ui-card flex items-center gap-3 px-4 py-2.5">
              <div>
                <div className="ui-label !text-[10px]">Ваш ELO-рейтинг</div>
                <div className="font-mono text-base font-extrabold text-mark tabular-nums">
                  {profile.onlineRatingPoints} · {tier.name}
                </div>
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

      {/* Step 1: Mode Selector */}
      <section aria-labelledby="duels-mode-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="duels-mode-heading" className="ui-heading text-lg">
            1. Оберіть режим дуелі
          </h2>
          <span className="font-mono text-xs text-ink-2">
            Обрано: <strong className="text-ink">{activeWorld.name}</strong>
          </span>
        </div>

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
                >
                  <span className="ui-mode-art">
                    <WorldArt world={world} />
                    <span className="ui-mode-check" aria-hidden="true">
                      <Check className="h-full w-full" strokeWidth={3.2} />
                    </span>
                  </span>
                  <span className="block px-3 pt-2.5 pb-3">
                    <span className="ui-heading block text-sm font-extrabold sm:text-[15px]">
                      {world.name}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-ink-2">
                      {world.mechanicPrimary}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Step 2: Topic, Difficulty, Format & Launch */}
      <section
        aria-labelledby="duels-launch-heading"
        style={{ borderTopColor: activeWorld.accentHex, borderTopWidth: '3px' }}
        className="ui-panel p-4 sm:p-6"
      >
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Selected mode overview */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                style={{ borderColor: activeWorld.accentHex, color: activeWorld.accentHex }}
                className="ui-tag font-mono"
              >
                {activeWorld.subtitle}
              </span>
            </div>
            <h2 id="duels-launch-heading" className="ui-title text-2xl sm:text-3xl">
              {activeWorld.name}
            </h2>
            <p className="text-sm leading-relaxed text-ink-2">{activeWorld.tagline}</p>
            <div className="ui-notice p-3 text-xs leading-relaxed text-ink-2">
              <div>
                <strong className="text-ink">Основна дія:</strong> {activeWorld.mechanicPrimary}
              </div>
              <div className="mt-1">
                <strong className="text-ink">Додатково:</strong> {activeWorld.mechanicSecondary}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                data-testid="sandbox-start-btn"
                onClick={() => onStartSandbox(selectedWorld, difficulty)}
                className="ui-btn ui-btn-secondary flex-1"
              >
                <FlaskConical className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                Пробний раунд ({DIFFICULTY_META[difficulty].label.toLowerCase()})
              </button>
              <button
                type="button"
                data-testid="open-tutorial-btn"
                onClick={() => onOpenTutorial(selectedWorld)}
                className="ui-btn ui-btn-secondary shrink-0"
              >
                <Compass className="h-4 w-4 shrink-0 text-mark" aria-hidden="true" />
                Як грати · туторіал
              </button>
            </div>
          </div>

          {/* Topic, Difficulty, Format & Matchmaking */}
          <div className="flex flex-col justify-between gap-4 border-t border-hair pt-4 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            {queueNotice !== null && !searching && (
              <p role="status" className="ui-notice p-3 text-sm">
                {QUEUE_NOTICE_TEXT[queueNotice]}
              </p>
            )}

            {/* Topic Selector */}
            <fieldset className="space-y-2">
              <legend className="ui-label flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                2. Тематика питань
              </legend>
              <div className="flex flex-wrap gap-1.5">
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
                      className="ui-choice !min-h-9 !gap-1.5 !px-2.5 !text-xs"
                    >
                      <span>{meta.shortLabel}</span>
                      <span className="font-mono text-[10px] text-ink-2">
                        {Math.round(meta.weight * 100)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Difficulty & Format row */}
            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset className="flex flex-col gap-2">
                <legend className="ui-label flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-mark" aria-hidden="true" />
                  3. Складність
                </legend>
                <div className="grid grid-cols-3 gap-1.5">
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
                        className="ui-choice !min-h-11 !flex-col !gap-0.5 !px-1.5 !py-1.5"
                      >
                        <span className="text-xs font-extrabold">{meta.label}</span>
                        <span className="font-mono text-[10px] text-ink-2">
                          {meta.roundSec}с · {Math.round(meta.weight * 100)}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="flex flex-col gap-2">
                <legend className="ui-label flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  4. Формат матчу
                </legend>
                <div className="grid grid-cols-2 gap-1.5">
                  {FORMATS.map((option) => (
                    <label
                      key={option}
                      className={`ui-choice min-h-11 cursor-pointer px-3 py-1.5 ${
                        format === option
                          ? '!border-accent !bg-accent/15 !text-ink shadow-[inset_0_0_0_1px_var(--ui-accent)]'
                          : ''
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
                      <span className="text-xs font-extrabold">{FORMAT_LABELS[option]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {/* Weighted Elo Explanation Strip */}
            <div
              data-testid="elo-multiplier-badge"
              className="ui-notice flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
            >
              <span className="flex items-center gap-1.5 font-semibold text-ink">
                <Shield className="h-3.5 w-3.5 shrink-0 text-mark" aria-hidden="true" />
                Множник ELO: <strong className="font-mono text-mark">{eloPct}%</strong>
              </span>
              <span className="text-ink-2">
                {topic === 'all'
                  ? 'Повний курс дає 100% приріст ELO з урахуванням сили суперника.'
                  : 'Вузька тема має меншу вагу ELO і м’яке обмеження росту після 1400.'}
              </span>
            </div>

            {!profile.isAuthenticated ? (
              <div className="ui-notice flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-ink">Онлайн-дуелі доступні після входу</p>
                  <p className="mt-1 text-xs text-ink-2">
                    Увійдіть в акаунт, щоб шукати суперників або створювати кімнати для друзів. Без
                    входу доступний пробний раунд ліворуч.
                  </p>
                </div>
                <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold shrink-0">
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Увійти для дуелей
                </button>
              </div>
            ) : searching ? (
              <div className="ui-card flex flex-col gap-3 p-5">
                <p role="status" className="font-bold text-ink">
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
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={!live}
                    onClick={() => actions.queueJoin(format, selectedWorld, topic, difficulty)}
                    className="ui-btn ui-btn-gold min-h-14 flex-col !items-start"
                  >
                    <span className="block font-extrabold">Знайти суперника</span>
                    <span className="block text-xs font-semibold opacity-85">
                      {activeWorld.name} · {DUEL_TOPIC_META[topic].shortLabel} · ELO {eloPct}%
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!live}
                    onClick={() => actions.createRoom(format, selectedWorld, topic, difficulty)}
                    className="ui-btn ui-btn-primary min-h-14 flex-col !items-start"
                  >
                    <span className="block font-extrabold">Створити кімнату</span>
                    <span className="block text-xs font-medium opacity-85">
                      Надішліть код другу
                    </span>
                  </button>
                </div>

                <form
                  className="flex flex-col gap-2 sm:flex-row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const trimmed = code.trim();
                    if (trimmed && live) actions.joinRoom(trimmed);
                  }}
                >
                  <label className="flex-1">
                    <span className="mb-1 block text-xs font-bold text-ink-2">
                      Код кімнати від друга
                    </span>
                    <input
                      value={code}
                      onChange={(event) =>
                        setCode(event.target.value.toUpperCase().slice(0, ROOM_CODE_MAX))
                      }
                      maxLength={ROOM_CODE_MAX}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="НАПР. AB12CD"
                      className="ui-input font-mono tracking-widest uppercase"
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
              </div>
            )}

            {profile.isAuthenticated && connection !== 'open' && (
              <p role="status" className="text-xs text-ink-2">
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
          </div>
        </div>
      </section>
    </main>
  );
};
