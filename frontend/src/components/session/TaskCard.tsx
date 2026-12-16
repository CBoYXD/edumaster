import React from 'react';
import type { SessionPhase } from './types';
import type { WorldTheme } from './worldThemes';

interface TaskCardProps {
  theme: WorldTheme;
  phase: SessionPhase;
  shake: boolean;
  actionVerb: string;
  difficulty: number;
  showStepTwo?: boolean;
  children: React.ReactNode;
}

/** Stage card with the step indicator; the body is the current step. */
export const TaskCard: React.FC<TaskCardProps> = ({
  theme,
  phase,
  shake,
  actionVerb,
  difficulty,
  showStepTwo = true,
  children,
}) => (
  <section
    className={`p-3.5 transition-transform sm:p-6 ${theme.cardBg} ${shake ? 'animate-shake-x' : ''}`}
  >
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-hair pb-2.5">
      <div className="ui-label flex flex-wrap items-center gap-2">
        <span
          aria-current={phase === 'question' ? 'step' : undefined}
          className={phase === 'question' ? 'ui-mark' : ''}
        >
          {phase === 'question' ? '' : '✓ '}
          {showStepTwo ? 'Крок 1: Формула' : 'Самоперевірка формули'}
        </span>
        {showStepTwo && (
          <>
            <span aria-hidden="true">→</span>
            <span
              aria-current={phase === 'mode_action' ? 'step' : undefined}
              className={phase === 'mode_action' ? 'ui-mark' : ''}
            >
              Крок 2: {actionVerb}
            </span>
          </>
        )}
      </div>
      <span className={`font-mono text-xs ${theme.textMuted}`}>
        Складність ×{difficulty.toFixed(1)}
      </span>
    </div>

    {children}
  </section>
);
