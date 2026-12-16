import { useEffect, useState } from 'react';
import { WORLD_MAP } from '../../data/topics';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleView as BattleSnapshot } from '../../types/battle';
import {
  describeBattle,
  DIFFICULTY_META,
  DUEL_TOPIC_META,
  FORMAT_LABELS,
  otherTeam,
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
    <section aria-labelledby="battle-title" className="ui-sheet mx-auto flex w-full max-w-4xl flex-col gap-4">
      <header className="ui-panel p-4">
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
        <h2 id="battle-title" className="ui-title mt-1 text-2xl sm:text-4xl">
          {screen.title}
        </h2>
        <p role="status" className="mt-1 text-sm text-ink-2">
          {screen.subtitle}
        </p>
        {screen.timerSeconds !== null && (
          <p className="mt-2 font-mono text-sm text-ink-2" aria-live="off">
            {screen.timerSeconds} с
          </p>
        )}
      </header>

      {error && (
        <p role="alert" className="ui-alert p-3 text-sm">
          {error}
        </p>
      )}

      {battle.format === 'team2v2' && (
        <ul className="ui-board" aria-label="Команди">
          {battle.teams.map((team) => (
            <li key={team.id} className="min-w-0 p-3">
              <span className="text-sm font-bold [overflow-wrap:anywhere]">
                {team.name}
              </span>
              {you?.teamId === team.id && (
                <span className="ml-2 text-xs text-ink-2">(ваша команда)</span>
              )}
              <span className="ml-2 font-mono text-lg">{team.score}</span>
            </li>
          ))}
        </ul>
      )}

      {round && screen.stem && (
        <div className="ui-panel p-4 sm:p-5">
          <p className="mt-2 text-lg font-bold [overflow-wrap:anywhere]">{screen.stem}</p>
          <div className="ui-answers mt-4">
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
                <span className="min-w-0 p-3 text-base font-bold [overflow-wrap:anywhere]">{choice.label}
                {choice.note && <span className="mt-1 block text-xs">{choice.note}</span>}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-2" aria-label="Гравці">
        {screen.seats.map((seat) => (
          <li
            key={seat.key}
            className="ui-card flex flex-wrap items-center justify-between gap-3 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="font-bold [overflow-wrap:anywhere]">
                {seat.name}
                {seat.isHost && <span className="ml-2 ui-label">господар</span>}
              </p>
              <p className="ui-label">
                {seat.tierName} · {seat.ratingPoints}
                {seat.teamName !== null && ` · ${seat.teamName}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {battle.status === 'waiting' && (
                <span className={seat.ready ? 'text-good' : 'text-ink-2'}>
                  {seat.ready ? 'готовий' : 'не готовий'}
                </span>
              )}
              {!seat.connected && <span className="text-bad">немає зв’язку</span>}
              <span className="font-mono">{seat.score}</span>
            </div>
          </li>
        ))}
      </ul>

      {screen.resultLine && (
        <p className="ui-panel p-4">
          {screen.resultLine}
          {screen.ratingLine && <span className="mt-1 block font-mono text-sm">{screen.ratingLine}</span>}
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
        {screen.canSwitchTeam && you && (
          <button
            type="button"
            onClick={() => actions.switchTeam(otherTeam(you.teamId))}
            className="ui-btn ui-btn-secondary"
          >
            Перейти до іншої команди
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
