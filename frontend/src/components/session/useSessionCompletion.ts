import { useEffect, useRef } from 'react';
import type { calculateSessionScore } from '../../engine/scoring';
import type { SessionType, TaskAnswerEvent, TeamRoomState } from '../../types/curriculum';

interface UseSessionCompletionParams {
  sessionType: SessionType;
  teamStatus: TeamRoomState['status'] | undefined;
  finished: boolean;
  events: TaskAnswerEvent[];
  summary: ReturnType<typeof calculateSessionScore>;
  finish: () => void;
  onSessionComplete: (
    events: TaskAnswerEvent[],
    totalScore: number,
    actionBonusTotal: number,
  ) => void;
  onTeamPlayerFinished?: () => void;
}

/** Ends the session when the team match finishes, and reports the result exactly once. */
export function useSessionCompletion({
  sessionType,
  teamStatus,
  finished,
  events,
  summary,
  finish,
  onSessionComplete,
  onTeamPlayerFinished,
}: UseSessionCompletionParams): void {
  const submittedRef = useRef(false);

  useEffect(() => {
    if (sessionType === 'team' && teamStatus === 'finished' && !finished) {
      finish();
    }
  }, [sessionType, teamStatus, finished, finish]);

  useEffect(() => {
    if (finished && !submittedRef.current) {
      submittedRef.current = true;
      if (sessionType === 'team') {
        onTeamPlayerFinished?.();
      }
      onSessionComplete(events, summary.totalScore, summary.actionBonusTotal);
    }
  }, [finished, events, summary, onSessionComplete, sessionType, onTeamPlayerFinished]);
}
