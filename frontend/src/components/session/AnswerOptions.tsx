import React from 'react';
import { Check, X } from 'lucide-react';
import type { GameTask, WorldMode } from '../../types/curriculum';
import { FitFormula } from '../FitFormula';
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

type OptionState = 'idle' | 'correct' | 'wrong' | 'other';

function getOptionState(
  feedback: AnswerFeedback | null,
  isCorrectOption: boolean,
  isSelected: boolean,
): OptionState {
  if (!feedback) return 'idle';
  if (isCorrectOption) return 'correct';
  if (isSelected && !feedback.correct) return 'wrong';
  return 'other';
}

export const AnswerOptions: React.FC<AnswerOptionsProps> = ({
  options,
  correctOptionId,
  feedback,
  onSelect,
}) => (
  <div className="ui-answers mt-4">
    {options.map((opt, idx) => {
      const state = getOptionState(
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
          data-state={state}
          data-latex={opt.isLatex || undefined}
          onClick={() => onSelect(opt.id)}
          className="ui-answer"
        >
          <span className="ui-answer-key">{idx + 1}</span>
          <span className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 px-2 py-2 text-center text-[15px] sm:items-start sm:px-3 sm:py-2.5 sm:text-left sm:text-lg">
            {opt.isLatex ? (
              <FitFormula latex={opt.label} />
            ) : (
              <span className="max-w-full font-semibold">{opt.label}</span>
            )}
            {(state === 'correct' || state === 'wrong') && (
              // Takes the width the card already has: a verdict must not rearrange the answers.
              <span className="flex w-0 min-w-full justify-center sm:justify-start">
                {state === 'correct' ? (
                  <span className="ui-tag text-good">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    Правильна відповідь
                  </span>
                ) : (
                  <span className="ui-tag text-bad">
                    <X className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    Ваш вибір — хибний
                  </span>
                )}
              </span>
            )}
          </span>
        </button>
      );
    })}
  </div>
);
