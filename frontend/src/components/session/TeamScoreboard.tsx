import React from 'react';
import { Users } from 'lucide-react';
import type { TeamRoomState } from '../../types/curriculum';

interface TeamScoreboardProps {
  teamRoom: TeamRoomState;
}

/** Live team scoreboard and the latest teammate action during team games. */
export const TeamScoreboard: React.FC<TeamScoreboardProps> = ({ teamRoom }) => (
  <div className="mb-4 rounded-xl border border-amber-400/30 bg-black/45 p-3 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 font-mono font-bold uppercase text-amber-300">
        <Users className="h-3.5 w-3.5" />
        КОМАНДНИЙ РАХУНОК · #{teamRoom.roomCode}
      </span>
      <div className="flex flex-wrap gap-2">
        {teamRoom.teams.map((t) => (
          <span
            key={t.id}
            className="flex items-center gap-1.5 rounded-md border border-white/15 bg-black/40 px-2.5 py-1 font-mono font-bold text-white"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.colorHex }} />
            {t.name}: {t.score}
          </span>
        ))}
      </div>
    </div>
    {teamRoom.feed[0] && (
      <div className="mt-2 border-t border-white/10 pt-1.5 text-[11px] text-stone-300">
        Останній хід: <strong className="text-white">{teamRoom.feed[0].callsign}</strong> —{' '}
        {teamRoom.feed[0].text}
      </div>
    )}
  </div>
);
