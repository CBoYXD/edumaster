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

  const stats = [
    { label: 'Усього очок', value: summary.totalScore.toLocaleString('uk-UA') },
    {
      label: 'Бонус за дії режиму',
      value: `+${summary.actionBonusTotal.toLocaleString('uk-UA')}`,
    },
    { label: `Точність (${summary.correctCount}/${answeredCount})`, value: `${accuracy}%` },
    { label: worldCfg.teamGoalLabel, value: goalValue },
  ];

  return (
    <div className={theme.pageBg}>
      <div className="mx-auto max-w-2xl">
        <div className={`p-4 sm:p-7 ${theme.cardBg}`}>
          <div className="flex items-center justify-between gap-3">
            <span className={theme.badgeBg}>
              {worldCfg.name} · {SESSION_TYPE_LABELS[sessionType]}
            </span>
            <Trophy className={`h-6 w-6 shrink-0 ${theme.accentText}`} aria-hidden="true" />
          </div>

          <h1 className="ui-title mt-3 text-2xl sm:text-3xl">{title}</h1>

          <dl className="ui-board mt-5">
            {stats.map((stat) => (
              <div key={stat.label} className="!basis-32">
                <dt>{stat.label}</dt>
                <dd className="!text-2xl">{stat.value}</dd>
              </div>
            ))}
          </dl>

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
            <div className="ui-notice mt-4 flex items-start gap-2.5 p-3 text-[13px]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-bad" aria-hidden="true" />
              <span>
                Античіт-захист зафіксував {summary.flaggedFastCount} відповіді швидше за 0,8 с.
              </span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {sessionType !== 'team' && (
              <button
                type="button"
                data-start="true"
                onClick={onPlayAgain}
                className={`flex-1 ${theme.accentBg}`}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Зіграти ще раз
              </button>
            )}
            <button type="button" onClick={onExit} className="ui-btn ui-btn-secondary flex-1">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Повернутися до хабу
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
