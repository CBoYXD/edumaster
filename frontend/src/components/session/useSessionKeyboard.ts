import { useEffect } from 'react';
import type { GameTask } from '../../types/curriculum';
import { OPTION_HOTKEYS } from './constants';
import type { AnswerFeedback, SessionPhase } from './types';

interface UseSessionKeyboardParams {
  paused: boolean;
  finished: boolean;
  phase: SessionPhase;
  feedback: AnswerFeedback | null;
  task: GameTask | undefined;
  lives: number;
  onExit: () => void;
  advanceToNext: (nextLives: number) => void;
  onSelectOption: (optionId: string) => void;
}

/** Esc exits, Enter/Space skips a wrong answer, 1-4 pick an answer option. */
export function useSessionKeyboard({
  paused,
  finished,
  phase,
  feedback,
  task,
  lives,
  onExit,
  advanceToNext,
  onSelectOption,
}: UseSessionKeyboardParams): void {
  useEffect(() => {
    if (paused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || phase !== 'question') return;
      if (e.key === 'Escape') {
        onExit();
        return;
      }
      if (feedback && !feedback.correct && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceToNext(lives);
        return;
      }
      if (!feedback && task?.options && OPTION_HOTKEYS.includes(e.key)) {
        const option = task.options[Number(e.key) - 1];
        if (option) {
          onSelectOption(option.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused, finished, phase, feedback, task, lives, onExit, advanceToNext, onSelectOption]);
}
