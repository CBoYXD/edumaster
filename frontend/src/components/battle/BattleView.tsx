import { Clock3, Lightbulb, LogOut } from 'lucide-react';
import { ExpandStage } from '../modes/ExpandStage';
import { padColors } from '../modes/three/duelPad';
import { useGameHotkeys } from '../useGameHotkeys';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { WORLD_MAP } from '../../data/topics';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleView as BattleSnapshot } from '../../types/battle';
import {
  describeBattle,
  DIFFICULTY_META,
  DUEL_TOPIC_META,
  FORMAT_LABELS,
  remainingFor,
  type ChoiceModel,
  type ConnectionState,
} from './battlePresenter';

const DuelScene = lazy(() => import('./DuelScene').then((m) => ({ default: m.DuelScene })));
interface BattleViewProps {
  battle: BattleSnapshot;
  connection: ConnectionState;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
}

const CHOICE_STATE: Record<ChoiceModel['state'], string> = {
  open: 'idle',
  picked: 'picked',
  correct: 'correct',
  wrong: 'wrong',
  locked: 'other',
};

/** Client time elapsed since the latest server frame. Re-renders a few times a second for countdowns. */
export function useElapsed(syncedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  return Math.max(0, now - syncedAt);
}

export function BattleView({ battle, connection, syncedAt, error, actions }: BattleViewProps) {
  const elapsed = useElapsed(syncedAt);
  const screen = describeBattle(battle, connection, remainingFor(battle, elapsed));
  const you = battle.youSeatIndex === null ? undefined : battle.seats[battle.youSeatIndex];
  const round = battle.round;
  const modeCfg = battle.mode ? WORLD_MAP[battle.mode] : undefined;
  const topicMeta = battle.topic ? DUEL_TOPIC_META[battle.topic] : undefined;
  const diffMeta = battle.difficulty ? DIFFICULTY_META[battle.difficulty] : undefined;

  const [hovered, setHovered] = useState(-1);
  const submitted = useRef<string | null>(null);
  const sceneMode = battle.mode ?? 'classic';
  const pick = (slot: number) => {
    const choice = screen.choices[slot];
    if (!round || !choice || choice.disabled || submitted.current === round.id) return;
    submitted.current = round.id;
    actions.submitAnswer(round.id, choice.id);
  };
  useEffect(() => {
    if (error || connection !== 'open') submitted.current = null;
  }, [error, connection]);
  useGameHotkeys((event) => {
    if (
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      /^[1-4]$/.test(event.key)
    ) {
      pick(Number(event.key) - 1);
    }
  });

  if (round && screen.stem) {
    const hinted = Boolean(round.excludedChoiceId);
    return (
      <section
        aria-labelledby="battle-title"
        data-arena
        data-mode={battle.mode ?? 'classic'}
        className="play-arena battle-arena"
        data-theme="dark"
      >
        <Suspense fallback={null}>
          <DuelScene
            mode={sceneMode}
            seed={battle.seed}
            key={battle.seed}
            pad={{
              choices: screen.choices,
              roundId: round.id,
              number: round.index + 1,
              hovered,
              pick,
              question: screen.stem,
              picked: round.choices.findIndex((choice) => choice.id === round.myChoiceId),
            }}
          />
        </Suspense>
        <div className="arena-top">
          <details className="arena-menu">
            <summary className="arena-btn icon" aria-label="Меню дуелі">
              <LogOut size={17} />
            </summary>
            <div className="arena-menu-body">
              <p>
                {modeCfg?.name} · Кімната {battle.roomCode}
              </p>
              <p>Якщо вийти зараз, дуель завершиться для обох гравців.</p>
              {screen.canLeave && (
                <button type="button" className="arena-btn" onClick={() => actions.leaveRoom()}>
                  {screen.leaveLabel}
                </button>
              )}
            </div>
          </details>
          <h2 className="arena-tag" id="battle-title">
            {screen.title}
          </h2>
          <div className="arena-stats">
            <span>
              {round.index + 1} / {round.total}
            </span>
            <span className="arena-clock" role="timer">
              <Clock3 size={16} />
              {screen.timerSeconds} с
            </span>
          </div>
          <button
            type="button"
            className="arena-btn hint"
            data-testid="use-hint"
            disabled={hinted || !screen.canAnswer}
            aria-label={hinted ? 'Підказку використано' : 'Підказка −1 бал'}
            onClick={() => actions.requestHint(round.id)}
          >
            <Lightbulb size={17} />
            <span className="wide">{hinted ? 'Використано' : 'Підказка'}</span>
            <b>−1</b>
          </button>
          <ExpandStage />
        </div>
        <div className="match-score">
          {screen.seats.map((s) => (
            <span key={s.key} className={s.isYou ? 'own' : ''}>
              <span>
                {s.name}
                {s.connected ? '' : ' · офлайн'}
              </span>{' '}
              <b>{s.score}</b>
            </span>
          ))}
        </div>
        <div className="match-choices">
          <p className="match-stem">{screen.stem}</p>
          <div className="option-row">
            {screen.choices.map((choice, index) => (
              <button
                key={choice.id}
                type="button"
                data-testid="battle-choice"
                data-state={CHOICE_STATE[choice.state]}
                disabled={choice.disabled}
                className="arena-btn"
                onClick={() => pick(index)}
                onPointerEnter={() => setHovered(index)}
                onPointerLeave={() => setHovered(-1)}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(-1)}
              >
                <span
                  className="ui-answer-key"
                  style={
                    choice.state === 'open'
                      ? { color: padColors[index], borderColor: padColors[index] }
                      : undefined
                  }
                >
                  {index + 1}
                </span>
                <span>
                  {choice.label}
                  {choice.note && <small>{choice.note}</small>}
                </span>
              </button>
            ))}
          </div>
          <p role="status">{error || screen.subtitle}</p>
        </div>
      </section>
    );
  }
  return (
    <section
      aria-labelledby="battle-title"
      className="ui-sheet mx-auto flex w-full max-w-3xl flex-col gap-4"
    >
      <header className="ui-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="ui-label">
            Кімната {battle.roomCode}
            {battle.format ? ` · ${FORMAT_LABELS[battle.format]}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            {modeCfg && (
              <span
                style={{ borderColor: modeCfg.accentHex, color: modeCfg.accentHex }}
                className="ui-tag"
              >
                {modeCfg.name}
              </span>
            )}
            {topicMeta && <span className="ui-tag text-ink-2">{topicMeta.shortLabel}</span>}
            {diffMeta && <span className="ui-tag text-ink-2">{diffMeta.label}</span>}
            {typeof battle.eloMultiplier === 'number' && (
              <span className="ui-tag text-mark">
                ELO {Math.round(battle.eloMultiplier * 100)}%
              </span>
            )}
          </div>
        </div>
        <h2 id="battle-title" className="ui-title mt-2 text-2xl sm:text-3xl">
          {screen.title}
        </h2>
        <p role="status" className="mt-1.5 text-sm text-ink-2">
          {screen.subtitle}
        </p>
        {screen.timerSeconds !== null && (
          <p
            className="mt-2 font-mono text-sm font-semibold text-mark tabular-nums"
            aria-live="off"
          >
            {screen.timerSeconds} с
          </p>
        )}
      </header>

      {error && (
        <p role="alert" className="ui-alert p-3.5 text-sm">
          {error}
        </p>
      )}

      <ul
        className="divide-y divide-hair overflow-hidden rounded-xl border border-hair bg-sheet"
        aria-label="Гравці"
      >
        {screen.seats.map((seat) => (
          <li
            key={seat.key}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
          >
            <div className="min-w-0">
              <p className="font-semibold text-ink [overflow-wrap:anywhere]">
                {seat.name}
                {seat.isHost && <span className="ui-label ml-2">господар</span>}
              </p>
              <p className="ui-label mt-0.5">
                {seat.tierName} · {seat.ratingPoints}
                {seat.teamName !== null && ` · ${seat.teamName}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {battle.status === 'waiting' && (
                <span className={seat.ready ? 'text-good' : 'text-ink-3'}>
                  {seat.ready ? 'готовий' : 'не готовий'}
                </span>
              )}
              {!seat.connected && <span className="text-bad">немає зв’язку</span>}
              <span className="font-mono font-semibold tabular-nums">{seat.score}</span>
            </div>
          </li>
        ))}
      </ul>

      {screen.resultLine && (
        <p className="ui-panel p-4 text-sm">
          {screen.resultLine}
          {screen.ratingLine && (
            <span className="mt-1 block font-mono text-sm text-mark">{screen.ratingLine}</span>
          )}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {screen.canToggleReady && you && (
          <button
            type="button"
            onClick={() => actions.setReady(!you.ready)}
            className="ui-btn ui-btn-primary"
          >
            {screen.readyLabel}
          </button>
        )}
        {screen.canRetry && (
          <button
            type="button"
            onClick={() => actions.retrySettlement()}
            className="ui-btn ui-btn-primary"
          >
            Зберегти ще раз
          </button>
        )}
        {screen.canLeave && (
          <button
            type="button"
            onClick={() => actions.leaveRoom()}
            className="ui-btn ui-btn-secondary"
          >
            {screen.leaveLabel}
          </button>
        )}
      </div>
    </section>
  );
}
