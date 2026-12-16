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
    <div className="mb-4 space-y-2">
      <div
        aria-hidden="true"
        className="ui-meter transition-all duration-300"
        style={{ '--value': `${progressPct}%` } as React.CSSProperties}
      />
      {showTimer && (
        <div className="flex items-center gap-2.5">
          <span className="ui-label">Час</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hair">
            <div
              className={`h-full transition-all duration-100 ${
                timePct < TIME_BAR_DANGER_PCT
                  ? 'bg-bad'
                  : timePct < TIME_BAR_WARNING_PCT
                    ? 'bg-[var(--ui-warn)]'
                    : 'bg-ink'
              }`}
              style={{ width: `${timePct}%` }}
            />
          </div>
          <span
            className={`w-14 text-right font-mono text-xs font-semibold tabular-nums ${
              timePct < TIME_BAR_DANGER_PCT ? 'text-bad' : 'text-ink-2'
            }`}
          >
            {(timeLeftMs / 1000).toFixed(1)} с
          </span>
        </div>
      )}
    </div>
  );
};
