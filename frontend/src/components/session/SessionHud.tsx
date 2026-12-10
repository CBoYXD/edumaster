import React from 'react';
import { ArrowLeft, Heart } from 'lucide-react';
import { LIFE_SLOTS } from './constants';

interface SessionHudProps {
  worldName: string;
  sessionLabel: string;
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
  sessionLabel,
  index,
  taskCount,
  showLives,
  lives,
  combo,
  streak,
  score,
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
        {worldName} · {sessionLabel}
      </span>
    </div>

    <dl className="ui-board">
      <div>
        <dt>Завдання</dt>
        <dd>
          {index + 1} з {taskCount}
        </dd>
      </div>
      <div>
        <dt>Очки</dt>
        <dd>{score.toLocaleString('uk-UA')}</dd>
      </div>
      <div>
        <dt>Серія</dt>
        <dd>
          {streak} · ×{combo.toFixed(1)}
        </dd>
      </div>
      {showLives && (
        <div>
          <dt>Життя</dt>
          <dd>
            {lives} з {LIFE_SLOTS.length}
            <span className="flex gap-0.5" aria-hidden="true">
              {LIFE_SLOTS.map((i) => (
                <Heart
                  key={i}
                  className={`h-4 w-4 ${i < lives ? 'fill-current text-bad' : 'text-ink-2'}`}
                />
              ))}
            </span>
          </dd>
        </div>
      )}
    </dl>
  </div>
);
