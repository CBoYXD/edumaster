import React from 'react';
import { Users } from 'lucide-react';
import type { TeamRoomState } from '../../types/curriculum';

interface TeamScoreboardProps {
  teamRoom: TeamRoomState;
}

/** Live team scoreboard and the latest teammate action during team games. */
export const TeamScoreboard: React.FC<TeamScoreboardProps> = ({ teamRoom }) => (
  <div className="mb-3">
    <div className="ui-label mb-1 flex items-center gap-1.5">
      <Users className="h-3.5 w-3.5" aria-hidden="true" />
      КОМАНДНИЙ РАХУНОК · #{teamRoom.roomCode}
    </div>
    <ul className="ui-board">
      {teamRoom.teams.map((t) => (
        <li key={t.id} className={`ui-team-${t.id} border-t-4 border-[var(--team)]`}>
          <span className="block text-xs font-extrabold uppercase">{t.name}</span>
          <span className="block font-mono text-2xl font-bold tabular-nums">{t.score}</span>
        </li>
      ))}
    </ul>
    {teamRoom.feed[0] && (
      <div className="mt-1.5 text-xs text-ink-2">
        Останній хід: <strong className="text-ink">{teamRoom.feed[0].callsign}</strong> —{' '}
        {teamRoom.feed[0].text}
      </div>
    )}
  </div>
);
