import React from 'react';
import type { GameTask, WorldMode } from '../../types/curriculum';
import { MathFormula } from '../MathFormula';
import type { AnswerFeedback } from './types';
import type { WorldTheme } from './worldThemes';

interface AnswerOptionsProps {
  world: WorldMode;
  theme: WorldTheme;
  options: NonNullable<GameTask['options']>;
  correctOptionId?: string;
  feedback: AnswerFeedback | null;
  onSelect: (optionId: string) => void;
}

function getOptionStateClass(
  world: WorldMode,
  theme: WorldTheme,
  feedback: AnswerFeedback | null,
  isCorrectOption: boolean,
  isSelected: boolean,
): string {
  if (!feedback) return theme.optionIdle;
  if (isCorrectOption) {
    return world === 'bureau'
      ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-600'
      : 'border-emerald-500 bg-emerald-600/25 text-emerald-100 ring-2 ring-emerald-500';
  }
  if (isSelected && !feedback.correct) {
    return world === 'bureau'
      ? 'border-red-600 bg-red-50 text-red-950 ring-2 ring-red-600'
      : 'border-red-500 bg-red-600/25 text-red-100 ring-2 ring-red-500';
  }
  return `${theme.optionIdle} opacity-50`;
}

export const AnswerOptions: React.FC<AnswerOptionsProps> = ({
  world,
  theme,
  options,
  correctOptionId,
  feedback,
  onSelect,
}) => (
  <div className="mt-6 grid gap-3 sm:grid-cols-2">
    {options.map((opt, idx) => {
      const stateClass = getOptionStateClass(
        world,
        theme,
        feedback,
        opt.id === correctOptionId,
        feedback?.selectedOptionId === opt.id,
      );

      return (
        <button
          key={opt.id}
          type="button"
          disabled={Boolean(feedback)}
          data-testid={`task-option-${idx}`}
          onClick={() => onSelect(opt.id)}
          className={`group relative flex min-h-[76px] items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-all ${stateClass}`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-current/20 font-mono text-xs font-bold opacity-70">
            {idx + 1}
          </span>
          <div className="flex-1 overflow-x-auto text-base sm:text-lg">
            {opt.isLatex ? (
              <MathFormula latex={opt.label} />
            ) : (
              <span className="font-semibold">{opt.label}</span>
            )}
          </div>
        </button>
      );
    })}
  </div>
);
