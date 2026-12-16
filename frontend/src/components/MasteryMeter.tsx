import React from 'react';

/** Mastery as a ruled bar with the number next to it. */
export const MasteryMeter: React.FC<{ percent: number; className?: string }> = ({
  percent,
  className = '',
}) => (
  <span className={`flex items-center gap-2.5 ${className}`}>
    <span
      aria-hidden="true"
      className="ui-meter flex-1"
      style={{ '--value': `${percent}%` } as React.CSSProperties}
    />
    <span className="w-9 shrink-0 text-right font-mono text-xs font-semibold text-ink-2 tabular-nums">
      {percent}%
    </span>
  </span>
);

/** The same mastery on one compact line: a slim track and the labelled number. */
export const MasteryLine: React.FC<{ percent: number }> = ({ percent }) => (
  <span className="flex items-center gap-2.5 text-xs font-bold">
    <span
      aria-hidden="true"
      className="ui-meter-slim"
      style={{ '--value': `${percent}%` } as React.CSSProperties}
    />
    <span className="font-mono tabular-nums">Опановано {percent}%</span>
  </span>
);
