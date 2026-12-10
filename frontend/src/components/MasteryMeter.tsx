import React from 'react';

/** Mastery as a ruled bar with the number next to it. */
export const MasteryMeter: React.FC<{ percent: number; className?: string }> = ({
  percent,
  className = '',
}) => (
  <span className={`flex items-center gap-2 ${className}`}>
    <span
      aria-hidden="true"
      className="ui-meter flex-1"
      style={{ '--value': `${percent}%` } as React.CSSProperties}
    />
    <span className="w-10 shrink-0 text-right font-mono text-sm font-bold tabular-nums">
      {percent}%
    </span>
  </span>
);
