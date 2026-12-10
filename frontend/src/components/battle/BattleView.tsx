import { useEffect, useState } from 'react';
import type { BattleActions } from '../../hooks/useBattleSocket';
import type { BattleView as BattleSnapshot } from '../../types/battle';
import {
  describeBattle,
  FORMAT_LABELS,
  otherTeam,
  remainingFor,
  type BattleTone,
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

const TONE_CARD: Record<BattleTone, string> = {
  neutral: 'border-stone-200 bg-white',
  live: 'border-amber-300 bg-amber-50',
  success: 'border-emerald-300 bg-emerald-50',
  danger: 'border-rose-300 bg-rose-50',
};

const CHOICE_STYLE: Record<ChoiceModel['state'], string> = {
  open: 'border-stone-300 bg-white hover:border-amber-400 active:scale-[0.99]',
  picked: 'border-amber-500 bg-amber-100 font-semibold',
  correct: 'border-emerald-500 bg-emerald-100 font-semibold',
  wrong: 'border-rose-400 bg-rose-100 line-through',
  locked: 'border-stone-200 bg-stone-50 text-stone-400',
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

  return (
    <section aria-labelledby="battle-title" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <header className={`rounded-2xl border p-5 ${TONE_CARD[screen.tone]}`}>
        <p className="text-xs tracking-wide text-stone-500 uppercase">
          Кімната {battle.roomCode}
          {battle.format ? ` · ${FORMAT_LABELS[battle.format]}` : ''}
        </p>
        <h2 id="battle-title" className="mt-1 text-2xl font-semibold text-stone-900">
          {screen.title}
        </h2>
        <p role="status" className="mt-1 text-sm text-stone-600">
          {screen.subtitle}
        </p>
        {screen.timerSeconds !== null && (
          <p className="mt-2 font-mono text-sm text-stone-700" aria-live="off">
            {screen.timerSeconds} с
          </p>
        )}
      </header>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      <ul className="grid grid-cols-2 gap-3" aria-label="Команди">
        {battle.teams.map((team) => (
          <li key={team.id} className="rounded-xl border border-stone-200 bg-white p-3">
            <span className="text-sm font-medium" style={{ color: team.colorHex }}>
              {team.name}
            </span>
            {battle.format === 'team2v2' && you?.teamId === team.id && (
              <span className="ml-2 text-xs text-stone-600">(ваша команда)</span>
            )}
            <span className="ml-2 font-mono text-lg text-stone-900">{team.score}</span>
          </li>
        ))}
      </ul>

      {round && screen.stem && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-xs text-stone-500">{screen.roundLabel}</p>
          <p className="mt-2 text-lg text-stone-900">{screen.stem}</p>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {screen.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                data-testid="battle-choice"
                data-state={choice.state}
                disabled={choice.disabled}
                onClick={() => actions.submitAnswer(round.id, choice.id)}
                className={`min-h-12 rounded-xl border-2 px-4 py-3 text-left transition disabled:cursor-not-allowed ${CHOICE_STYLE[choice.state]}`}
              >
                <span className="block text-base">{choice.label}</span>
                {choice.note && <span className="mt-1 block text-xs text-stone-700">{choice.note}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-2" aria-label="Гравці">
        {screen.seats.map((seat) => (
          <li
            key={seat.key}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3"
          >
            <div className="min-w-0">
              <p className="break-all font-medium text-stone-900">
                {seat.name}
                {seat.isHost && <span className="ml-2 text-xs text-stone-500">господар</span>}
              </p>
              <p className="text-xs text-stone-500">
                {seat.tierName} · {seat.ratingPoints}
                {seat.teamName !== null && ` · ${seat.teamName}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {battle.status === 'waiting' && (
                <span className={seat.ready ? 'text-emerald-700' : 'text-stone-500'}>
                  {seat.ready ? 'готовий' : 'не готовий'}
                </span>
              )}
              {!seat.connected && <span className="text-rose-700">немає зв’язку</span>}
              <span className="font-mono text-stone-900">{seat.score}</span>
            </div>
          </li>
        ))}
      </ul>

      {screen.resultLine && (
        <p className="rounded-xl border border-stone-200 bg-white p-4 text-stone-800">
          {screen.resultLine}
          {screen.ratingLine && <span className="mt-1 block font-mono text-sm">{screen.ratingLine}</span>}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {screen.canToggleReady && you && (
          <button
            type="button"
            onClick={() => actions.setReady(!you.ready)}
            className="min-h-11 rounded-xl bg-stone-900 px-5 py-2 text-white disabled:opacity-50"
          >
            {screen.readyLabel}
          </button>
        )}
        {screen.canSwitchTeam && you && (
          <button
            type="button"
            onClick={() => actions.switchTeam(otherTeam(you.teamId))}
            className="min-h-11 rounded-xl border border-stone-300 bg-white px-5 py-2 text-stone-800"
          >
            Перейти до іншої команди
          </button>
        )}
        {screen.canRetry && (
          <button
            type="button"
            onClick={() => actions.retrySettlement()}
            className="min-h-11 rounded-xl bg-stone-900 px-5 py-2 text-white"
          >
            Зберегти ще раз
          </button>
        )}
        {screen.canLeave && (
          <button
            type="button"
            onClick={() => actions.leaveRoom()}
            className="min-h-11 rounded-xl border border-stone-300 bg-white px-5 py-2 text-stone-700"
          >
            {screen.leaveLabel}
          </button>
        )}
      </div>
    </section>
  );
}
