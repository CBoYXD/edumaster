import { useEffect, useState } from 'react';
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

interface BattleViewProps {
  battle: BattleSnapshot;
  connection: ConnectionState;
  syncedAt: number;
  error: string | null;
  actions: BattleActions;
}

const CHOICE_STATE: Record<ChoiceModel['state'], string> = {
  open: 'idle', picked: 'picked', correct: 'correct', wrong: 'wrong', locked: 'other',
};

/** Client time elapsed since the latest server frame. Re-renders a few times a second for countdowns. */
export function useElapsed(syncedAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  return now - syncedAt;
}

export function BattleView({ battle, connection, syncedAt, error, actions }: BattleViewProps) {
  const elapsed = useElapsed(syncedAt);
  const screen = describeBattle(battle, connection, remainingFor(battle, elapsed));
  const you = battle.youSeatIndex === null ? undefined : battle.seats[battle.youSeatIndex];
  const round = battle.round;
  const modeCfg = battle.mode ? WORLD_MAP[battle.mode] : undefined;
  const topicMeta = battle.topic ? DUEL_TOPIC_META[battle.topic] : undefined;
  const diffMeta = battle.difficulty ? DIFFICULTY_META[battle.difficulty] : undefined;

  return (
    <section aria-labelledby="battle-title" className="ui-sheet mx-auto flex w-full max-w-3xl flex-col gap-5">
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
          <p className="mt-2 font-mono text-sm font-semibold text-mark tabular-nums" aria-live="off">
            {screen.timerSeconds} с
          </p>
        )}
      </header>

      {error && (
        <p role="alert" className="ui-alert p-3.5 text-sm">
          {error}
        </p>
      )}

      {round && screen.stem && (
        <div className="ui-panel p-5 sm:p-6">
          <p className="text-lg font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
            {screen.stem}
          </p>
          <div className="ui-answers mt-5">
            {screen.choices.map((choice, index) => (
              <button
                key={choice.id}
                type="button"
                data-testid="battle-choice"
                data-state={CHOICE_STATE[choice.state]}
                disabled={choice.disabled}
                onClick={() => actions.submitAnswer(round.id, choice.id)}
                className="ui-answer"
              >
                <span className="ui-answer-key">{index + 1}</span>
                <span className="min-w-0 p-3 text-base font-semibold [overflow-wrap:anywhere]">
                  {choice.label}
                  {choice.note && <span className="mt-1 block text-xs text-ink-2">{choice.note}</span>}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="divide-y divide-hair overflow-hidden rounded-xl border border-hair bg-sheet" aria-label="Гравці">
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
          {screen.ratingLine && <span className="mt-1 block font-mono text-sm text-mark">{screen.ratingLine}</span>}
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
