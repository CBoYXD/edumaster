import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface SessionHudProps {
  /** Zero-based index of the current task. */
  index: number;
  taskCount: number;
  streak: number;
  isPractice?: boolean;
  onExit: () => void;
}

export const SessionHud: React.FC<SessionHudProps> = ({
  index,
  taskCount,
  streak,
  isPractice = false,
  onExit,
}) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-hair pb-3">
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onExit}
        aria-label="Вийти із сесії"
        className="ui-link !min-h-8 !text-xs"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Вийти
      </button>
      <span className="h-4 w-px bg-hair" aria-hidden="true" />
      <span className="ui-heading text-sm text-ink sm:text-base">
        {isPractice ? 'Генератор задач' : 'Формули (SRS)'}
      </span>
    </div>

    <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
      <span className="text-ink-2">
        {isPractice ? 'Задача' : 'Завдання'}{' '}
        <strong className="text-ink">
          {index + 1}/{taskCount}
        </strong>
      </span>
      <span className="text-ink-2">
        Серія <strong className="text-mark">{streak}</strong>
      </span>
      <span className="hidden text-ink-3 sm:inline">без очок</span>
    </div>
  </div>
);
