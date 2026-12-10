import React from 'react';

interface ActionToastProps {
  text: string;
}

/** Summary of the last completed mode action, shown above the next question. */
export const ActionToast: React.FC<ActionToastProps> = ({ text }) => (
  <div className="ui-notice mb-3 px-3 py-2 text-[13px] font-semibold">{text}</div>
);
