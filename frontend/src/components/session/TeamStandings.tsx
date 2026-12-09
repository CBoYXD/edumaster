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
  <div className="mt-5 space-y-2.5 rounded-xl border border-current/15 bg-black/20 p-4">
    <div className="flex items-center justify-between">
      <span className={`font-mono text-xs uppercase ${theme.textMuted}`}>
        Підсумок команд (Кімната #{teamRoom.roomCode})
      </span>
      {onHostEndMatch && (
        <button
          type="button"
          onClick={onHostEndMatch}
          className="rounded-md bg-amber-400 px-2.5 py-1 text-xs font-bold text-stone-950 hover:bg-amber-300"
        >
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
          <div key={team.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
            <div className="flex items-center justify-between text-sm font-bold">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: team.colorHex }} />
                {team.name}
              </span>
              <span className="font-mono tabular-nums">
                {team.score.toLocaleString('uk-UA')} очок · {team.modeProgress}{' '}
                {teamGoalLabel.toLowerCase()}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-2 text-xs opacity-80">
              {members.map((m) => (
                <span key={m.id} className="rounded bg-white/10 px-2 py-0.5">
                  {m.callsign}: {m.score} ({m.solved}/{teamRoom.questionCount})
                  {m.finished ? ' ✓' : ' ...'}
                </span>
              ))}
            </div>
          </div>
        );
      })}
  </div>
);
