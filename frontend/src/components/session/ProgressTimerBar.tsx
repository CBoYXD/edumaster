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
  showTimer,
  timeLeftMs,
  timeLimitSec,
}) => {
  const progressPct = Math.round(((index + 1) / taskCount) * 100);
  const timePct = Math.max(0, Math.min(100, (timeLeftMs / (timeLimitSec * 1000)) * 100));

  return (
    <div className="mb-4 space-y-1.5">
      <div
        aria-hidden="true"
        className="ui-meter !h-2 transition-all duration-300"
        style={{ '--value': `${progressPct}%` } as React.CSSProperties}
      />
      {showTimer && (
        <div className="flex items-center gap-2">
          <span className="ui-label">Час</span>
          <div className="h-3 flex-1 overflow-hidden border border-line bg-sheet">
            <div
              className={`h-full transition-all duration-100 ${
                timePct < TIME_BAR_DANGER_PCT
                  ? 'bg-bad'
                  : timePct < TIME_BAR_WARNING_PCT
                    ? 'bg-[var(--ui-warn)]'
                    : 'bg-accent'
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
          <span
            className={`w-16 text-right font-mono text-sm font-bold tabular-nums ${
              timePct < TIME_BAR_DANGER_PCT ? 'text-bad' : ''
            }`}
          >
            {(timeLeftMs / 1000).toFixed(1)} с
          </span>
        </div>
      )}
    </div>
  );
};
