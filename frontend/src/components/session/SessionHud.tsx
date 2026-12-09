import React from 'react';
import { ArrowLeft, Flame, Heart } from 'lucide-react';
import { LIFE_SLOTS } from './constants';

interface SessionHudProps {
  worldName: string;
  /** Zero-based index of the current task. */
  index: number;
  taskCount: number;
  showLives: boolean;
  lives: number;
  combo: number;
  streak: number;
  score: number;
  onExit: () => void;
}

export const SessionHud: React.FC<SessionHudProps> = ({
  worldName,
  index,
  taskCount,
  showLives,
  lives,
  combo,
  streak,
  score,
  onExit,
}) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onExit}
        aria-label="Вийти із сесії"
        className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-bold text-white hover:bg-black/50"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Вийти
      </button>
      <span className="font-serif text-base font-bold text-white">{worldName}</span>
      <span className="font-mono text-xs text-stone-400 tabular-nums">
        {index + 1} / {taskCount}
      </span>
    </div>

    <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
      {showLives && (
        <div className="flex items-center gap-1" aria-label={`Залишилось життів: ${lives}`}>
          {LIFE_SLOTS.map((i) => (
            <Heart
              key={i}
              className={`h-4 w-4 ${i < lives ? 'fill-red-500 text-red-500' : 'text-stone-600'}`}
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 rounded-md border border-white/15 bg-black/30 px-2.5 py-1 text-amber-300">
        <Flame className="h-3.5 w-3.5" />
        <span>
          ×{combo.toFixed(1)} ({streak})
        </span>
      </div>

      <div className="rounded-md border border-white/15 bg-black/30 px-2.5 py-1 font-bold text-white">
        {score.toLocaleString('uk-UA')} очок
      </div>
    </div>
  </div>
);
