import { useCallback, useEffect, useState } from 'react';
import { QUESTION_TICK_MS } from './constants';

interface UseQuestionTimerParams {
  initialLimitSec: number;
  /** Countdown only runs while true. */
  active: boolean;
  /** Called once when the countdown reaches zero. */
  onExpire: () => void;
}

export function useQuestionTimer({ initialLimitSec, active, onExpire }: UseQuestionTimerParams) {
  const [timeLeftMs, setTimeLeftMs] = useState(() => initialLimitSec * 1000);

  const reset = useCallback((limitSec: number) => {
    setTimeLeftMs(limitSec * 1000);
  }, []);

  const applyPenalty = useCallback((penaltyMs: number, floorMs: number) => {
    setTimeLeftMs((prev) => Math.max(floorMs, prev - penaltyMs));
  }, []);

  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => {
      setTimeLeftMs((prev) => {
        if (prev <= QUESTION_TICK_MS) {
          clearInterval(interval);
          onExpire();
          return 0;
        }
        return prev - QUESTION_TICK_MS;
      });
    }, QUESTION_TICK_MS);
    return () => clearInterval(interval);
  }, [active, onExpire]);

  return { timeLeftMs, reset, applyPenalty };
}
