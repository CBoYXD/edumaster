import React from 'react';
import { ArrowRight, XCircle } from 'lucide-react';
import type { WorldMode } from '../../types/curriculum';
import { MathFormula } from '../MathFormula';
import type { WorldTheme } from './worldThemes';

interface WrongAnswerFeedbackProps {
  world: WorldMode;
  theme: WorldTheme;
  message?: string;
  answerDisplayLatex?: string;
  explanation: string;
  onNext: () => void;
}

/** Wrong-answer message with the correct answer and explanation. */
export const WrongAnswerFeedback: React.FC<WrongAnswerFeedbackProps> = ({
  world,
  theme,
  message,
  answerDisplayLatex,
  explanation,
  onNext,
}) => (
  <div
    role="status"
    className={`mt-6 rounded-xl border p-4 sm:p-5 ${
      world === 'bureau'
        ? 'border-red-300 bg-red-50 text-red-950'
        : 'border-red-500/40 bg-red-950/50 text-red-50'
    }`}
  >
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-bold">
        <XCircle className="h-5 w-5 text-red-500" />
        <span>{message || 'Помилка! Дію режиму пропущено — перевірте формулу:'}</span>
      </div>
      <button
        type="button"
        onClick={onNext}
        className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${theme.accentBg}`}
      >
        Далі
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>

    {answerDisplayLatex && (
      <div className="mt-3 rounded-lg bg-black/15 px-3 py-2.5 text-center text-lg">
        <MathFormula latex={answerDisplayLatex} displayMode />
      </div>
    )}

    <p className="mt-2.5 text-xs leading-relaxed opacity-90 sm:text-sm">{explanation}</p>
  </div>
);
