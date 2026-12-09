import React from 'react';
import { TIME_BAR_DANGER_PCT, TIME_BAR_WARNING_PCT } from './constants';

interface ProgressTimerBarProps {
  /** Zero-based index of the current task. */
  index: number;
  taskCount: number;
  accentHex: string;
  showTimer: boolean;
  timeLeftMs: number;
  timeLimitSec: number;
}

export const ProgressTimerBar: React.FC<ProgressTimerBarProps> = ({
  index,
  taskCount,
  accentHex,
  showTimer,
  timeLeftMs,
  timeLimitSec,
}) => {
  const progressPct = Math.round(((index + 1) / taskCount) * 100);
  const timePct = Math.max(0, Math.min(100, (timeLeftMs / (timeLimitSec * 1000)) * 100));

  return (
    <div className="mb-5 space-y-1.5">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${progressPct}%`, backgroundColor: accentHex }}
        />
      </div>
      {showTimer && (
        <div className="flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                timePct < TIME_BAR_DANGER_PCT
                  ? 'bg-red-500'
                  : timePct < TIME_BAR_WARNING_PCT
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
          <span className="w-12 text-right font-mono text-xs font-bold text-white tabular-nums">
            {(timeLeftMs / 1000).toFixed(1)} с
          </span>
        </div>
      )}
    </div>
  );
};
