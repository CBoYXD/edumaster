import { useCallback, useMemo, useState } from 'react';
import { calculateSessionScore } from '../../engine/scoring';
import type { SessionType, TaskAnswerEvent } from '../../types/curriculum';
import { STARTING_LIVES } from './constants';

interface RecordAnswerParams {
  event: TaskAnswerEvent;
  awarded: number;
  nextStreak: number;
  nextLives: number;
}

export function useSessionProgress(sessionType: SessionType, taskCount: number) {
  const [index, setIndex] = useState(0);
  const [events, setEvents] = useState<TaskAnswerEvent[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(STARTING_LIVES);
  const [finished, setFinished] = useState(false);

  const summary = useMemo(() => calculateSessionScore(events), [events]);

  const finish = useCallback(() => setFinished(true), []);

  const advanceToNext = useCallback(
    (nextLives: number) => {
      if (sessionType === 'survival' && nextLives <= 0) {
        setFinished(true);
        return;
      }
      if (index + 1 >= taskCount) {
        setFinished(true);
        return;
      }
      setIndex((prev) => prev + 1);
    },
    [index, taskCount, sessionType],
  );

  const recordAnswer = useCallback(
    ({ event, awarded, nextStreak, nextLives }: RecordAnswerParams) => {
      setEvents((prev) => [...prev, event]);
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setScore((prev) => prev + awarded);
      if (sessionType === 'survival' && !event.correct) {
        setLives(nextLives);
      }
    },
    [sessionType],
  );

  /** Adds the mode-action bonus to the score and to the latest answer event. */
  const applyActionBonus = useCallback((bonusPoints: number) => {
    if (bonusPoints > 0) {
      setScore((prev) => prev + bonusPoints);
    }
    setEvents((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const last = next[next.length - 1];
      next[next.length - 1] = {
        ...last,
        actionBonus: (last.actionBonus ?? 0) + bonusPoints,
      };
      return next;
    });
  }, []);

  return {
    index,
    events,
    score,
    streak,
    bestStreak,
    lives,
    finished,
    summary,
    finish,
    advanceToNext,
    recordAnswer,
    applyActionBonus,
  };
}
