import React from 'react';

interface ActionToastProps {
  text: string;
}

/** Summary of the last completed mode action, shown above the next question. */
export const ActionToast: React.FC<ActionToastProps> = ({ text }) => (
  <div className="mb-3 rounded-lg border border-emerald-500/35 bg-emerald-950/50 px-3.5 py-2 text-xs font-semibold text-emerald-200">
    {text}
  </div>
);
