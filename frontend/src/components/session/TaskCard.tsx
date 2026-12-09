import React from 'react';
import type { SessionPhase } from './types';
import type { WorldTheme } from './worldThemes';

interface TaskCardProps {
  theme: WorldTheme;
  phase: SessionPhase;
  shake: boolean;
  actionVerb: string;
  difficulty: number;
  children: React.ReactNode;
}

/** Stage card with the two-step indicator; the body is the current step. */
export const TaskCard: React.FC<TaskCardProps> = ({
  theme,
  phase,
  shake,
  actionVerb,
  difficulty,
  children,
}) => (
  <section
    className={`rounded-2xl border p-5 shadow-2xl sm:p-8 transition-transform ${theme.cardBg} ${
      shake ? 'animate-shake-x' : ''
    }`}
  >
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-3">
      <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
        <span
          className={`rounded px-2 py-0.5 ${
            phase === 'question'
              ? 'bg-amber-400 text-stone-950'
              : 'bg-emerald-500/20 text-emerald-400'
          }`}
        >
          Крок 1: Формула
        </span>
        <span className="opacity-40">→</span>
        <span
          className={`rounded px-2 py-0.5 ${
            phase === 'mode_action' ? 'bg-amber-400 text-stone-950' : 'opacity-50'
          }`}
        >
          Крок 2: {actionVerb}
        </span>
      </div>
      <span className={`font-mono text-xs ${theme.textMuted}`}>
        Складність ×{difficulty.toFixed(1)}
      </span>
    </div>

    {children}
  </section>
);
