import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface SessionHudProps {
  /** Zero-based index of the current task. */
  index: number;
  taskCount: number;
  streak: number;
  onExit: () => void;
}

export const SessionHud: React.FC<SessionHudProps> = ({
  index,
  taskCount,
  streak,
  onExit,
}) => (
  <div className="mb-3 space-y-2">
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onExit}
        aria-label="Вийти із сесії"
        className="ui-btn ui-btn-secondary !px-3"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Вийти
      </button>
      <span className="ui-heading min-w-0 flex-1 text-base sm:text-lg">
        Самоперевірка формул (SRS)
      </span>
      <span className="ui-tag font-mono text-ink-2">Самоперевірка SRS · без очок</span>
    </div>

    <dl className="ui-board">
      <div>
        <dt>Завдання</dt>
        <dd>
          {index + 1} з {taskCount}
        </dd>
      </div>
      <div>
        <dt>Серія</dt>
        <dd>{streak}</dd>
      </div>
    </dl>
  </div>
);
