import { useEffect, useRef } from 'react';
import type { calculateSessionScore } from '../../engine/scoring';
import type { TaskAnswerEvent } from '../../types/curriculum';

interface UseSessionCompletionParams {
  finished: boolean;
  events: TaskAnswerEvent[];
  summary: ReturnType<typeof calculateSessionScore>;
  onSessionComplete: (
    events: TaskAnswerEvent[],
    totalScore: number,
    actionBonusTotal: number,
  ) => void;
}

/** Reports a finished solo session exactly once. Online battles are settled by the server, not here. */
export function useSessionCompletion({
  finished,
  events,
  summary,
  onSessionComplete,
}: UseSessionCompletionParams): void {
  const submittedRef = useRef(false);

  useEffect(() => {
    if (finished && !submittedRef.current) {
      submittedRef.current = true;
      onSessionComplete(events, summary.totalScore, summary.actionBonusTotal);
    }
  }, [finished, events, summary, onSessionComplete]);
}
