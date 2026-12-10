import React from 'react';
import type { TeamRoomState } from '../../types/curriculum';
import type { WorldTheme } from './worldThemes';

interface TeamStandingsProps {
  theme: WorldTheme;
  teamRoom: TeamRoomState;
  teamGoalLabel: string;
  /** Present only when the viewer is the host and may end the match early. */
  onHostEndMatch?: () => void;
}

export const TeamStandings: React.FC<TeamStandingsProps> = ({
  theme,
  teamRoom,
  teamGoalLabel,
  onHostEndMatch,
}) => (
  <div className="mt-5 space-y-2.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className={`ui-label ${theme.textMuted}`}>
        Підсумок команд (Кімната #{teamRoom.roomCode})
      </span>
      {onHostEndMatch && (
        <button type="button" onClick={onHostEndMatch} className={theme.accentBg}>
          Завершити матч зараз
        </button>
      )}
    </div>
    {[...teamRoom.teams]
      .sort((a, b) => b.score - a.score)
      .map((team) => {
        const members = teamRoom.players.filter((p) => p.teamId === team.id);
        if (members.length === 0) return null;
        return (
          <div
            key={team.id}
            className={`ui-card ui-team-${team.id} !border-t-4 !border-t-[var(--team)]`}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-3 py-2">
              <span className="text-sm font-extrabold uppercase">{team.name}</span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {team.score.toLocaleString('uk-UA')} очок · {team.modeProgress}{' '}
                {teamGoalLabel.toLowerCase()}
              </span>
            </div>
            <ul className="border-t border-hair">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-1.5 text-[13px]"
                >
                  <span className="font-bold [overflow-wrap:anywhere]">{m.callsign}</span>
                  <span className="font-mono text-ink-2 tabular-nums">
                    {m.score} очок ({m.solved}/{teamRoom.questionCount}){' '}
                    {m.finished ? '✓ фініш' : '… грає'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
  </div>
);
