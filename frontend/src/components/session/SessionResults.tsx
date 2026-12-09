import React from 'react';
import { ArrowLeft, RotateCcw, ShieldAlert, Trophy } from 'lucide-react';
import type { BombHardwareState } from '../../engine/modeActions';
import type { calculateSessionScore } from '../../engine/scoring';
import type { SessionType, TeamRoomState, WorldMode } from '../../types/curriculum';
import type { WorldConfig } from '../../data/topics';
import { SESSION_TYPE_LABELS } from './constants';
import { TeamStandings } from './TeamStandings';
import type { WorldTheme } from './worldThemes';

interface SessionResultsProps {
  world: WorldMode;
  worldCfg: WorldConfig;
  theme: WorldTheme;
  sessionType: SessionType;
  summary: ReturnType<typeof calculateSessionScore>;
  answeredCount: number;
  teamRoom?: TeamRoomState | null;
  playerId: string;
  bombState: BombHardwareState;
  towerFloorCount: number;
  treasureBank: number;
  modeActionsDone: number;
  onHostEndTeamMatch?: () => void;
  onExit: () => void;
  onPlayAgain: () => void;
}

function getTeamTitle(teamRoom: TeamRoomState, playerId: string): string {
  if (teamRoom.status !== 'finished') return 'Ви фінішували! Очікуємо команди...';
  if (teamRoom.winnerTeamId === null) return 'Командна нічия!';
  const winnerTeam = teamRoom.teams.find((t) => t.id === teamRoom.winnerTeamId);
  const myTeamPlayer = teamRoom.players.find((p) => p.id === playerId);
  const myTeamWon = Boolean(myTeamPlayer && teamRoom.winnerTeamId === myTeamPlayer.teamId);
  return myTeamWon
    ? `Перемога! ${winnerTeam?.name ?? 'Ваша команда'} лідирує!`
    : `Перемогла ${winnerTeam?.name ?? 'інша команда'}`;
}

export const SessionResults: React.FC<SessionResultsProps> = ({
  world,
  worldCfg,
  theme,
  sessionType,
  summary,
  answeredCount,
  teamRoom,
  playerId,
  bombState,
  towerFloorCount,
  treasureBank,
  modeActionsDone,
  onHostEndTeamMatch,
  onExit,
  onPlayAgain,
}) => {
  const accuracy = answeredCount > 0 ? Math.round((summary.correctCount / answeredCount) * 100) : 0;
  const activeTeamRoom = sessionType === 'team' && teamRoom ? teamRoom : null;
  const isHost = activeTeamRoom ? activeTeamRoom.hostId === playerId : false;
  const bombDetonated =
    world === 'sapper' &&
    (bombState.strikes >= bombState.maxStrikes || bombState.bombTimerSec <= 0);

  const title = activeTeamRoom
    ? getTeamTitle(activeTeamRoom, playerId)
    : bombDetonated
      ? 'Бомба здетонувала!'
      : 'Сесію завершено';

  const goalValue =
    world === 'tower'
      ? `${towerFloorCount - 1} пов.`
      : world === 'treasure'
        ? `${treasureBank}`
        : world === 'sapper'
          ? `${bombState.modulesDefused}`
          : `${modeActionsDone}`;

  return (
    <div className={`min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 ${theme.pageBg}`}>
      <div className="mx-auto max-w-2xl">
        <div className={`rounded-2xl border p-6 shadow-2xl sm:p-8 ${theme.cardBg}`}>
          <div className="flex items-center justify-between">
            <span
              className={`rounded-md border px-2.5 py-1 font-mono text-xs font-bold uppercase ${theme.badgeBg}`}
            >
              {worldCfg.name} · {SESSION_TYPE_LABELS[sessionType]}
            </span>
            <Trophy className={`h-6 w-6 ${theme.accentText}`} />
          </div>

          <h1 className="mt-4 font-serif text-3xl font-bold">{title}</h1>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-current/10 bg-black/15 p-3.5 text-center">
              <div className="font-mono text-2xl font-bold tabular-nums">
                {summary.totalScore.toLocaleString('uk-UA')}
              </div>
              <div className={`mt-0.5 text-xs ${theme.textMuted}`}>Усього очок</div>
            </div>
            <div className="rounded-xl border border-current/10 bg-black/15 p-3.5 text-center">
              <div className="font-mono text-2xl font-bold tabular-nums">
                +{summary.actionBonusTotal.toLocaleString('uk-UA')}
              </div>
              <div className={`mt-0.5 text-xs ${theme.textMuted}`}>Бонус за дії режиму</div>
            </div>
            <div className="rounded-xl border border-current/10 bg-black/15 p-3.5 text-center">
              <div className="font-mono text-2xl font-bold tabular-nums">{accuracy}%</div>
              <div className={`mt-0.5 text-xs ${theme.textMuted}`}>
                Точність ({summary.correctCount}/{answeredCount})
              </div>
            </div>
            <div className="rounded-xl border border-current/10 bg-black/15 p-3.5 text-center">
              <div className="font-mono text-2xl font-bold tabular-nums">{goalValue}</div>
              <div className={`mt-0.5 text-xs ${theme.textMuted}`}>{worldCfg.teamGoalLabel}</div>
            </div>
          </div>

          {activeTeamRoom && (
            <TeamStandings
              theme={theme}
              teamRoom={activeTeamRoom}
              teamGoalLabel={worldCfg.teamGoalLabel}
              onHostEndMatch={
                activeTeamRoom.status !== 'finished' && isHost ? onHostEndTeamMatch : undefined
              }
            />
          )}

          {summary.flaggedFastCount > 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-500/15 p-3.5 text-xs">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Античіт-захист зафіксував {summary.flaggedFastCount} відповіді швидше за 0,8 с.
              </span>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            {sessionType !== 'team' && (
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold ${theme.accentBg}`}
              >
                <RotateCcw className="h-4 w-4" />
                Зіграти ще раз
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-current/25 px-5 py-3 text-sm font-bold hover:bg-black/10"
            >
              <ArrowLeft className="h-4 w-4" />
              Повернутися до хабу
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
