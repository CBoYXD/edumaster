import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { calculateTaskScore } from '../../engine/scoring';
import { isNumericMatch } from '../../engine/mentalMath';
import { soundEngine } from '../../services/sound';
import type { GameTask, TaskAnswerEvent, WorldMode } from '../../types/curriculum';
import {
  DEFAULT_TASK_TIME_LIMIT_SEC,
  KEYPAD_PENALTY_FLOOR_MS,
  KEYPAD_PENALTY_MIN_REMAINING_MS,
  KEYPAD_PENALTY_MS,
  MIN_RECORDED_RESPONSE_MS,
  SHAKE_DURATION_MS,
  TIMEOUT_MESSAGE,
} from './constants';
import type { AnswerFeedback, SessionPhase } from './types';
import { useQuestionTimer } from './useQuestionTimer';

interface UseTaskAnswerParams {
  paused: boolean;
  skipModeAction?: boolean;
  world: WorldMode;
  isTimed: boolean;
  task: GameTask | undefined;
  index: number;
  finished: boolean;
  streak: number;
  lives: number;
  recordAnswer: (params: {
    event: TaskAnswerEvent;
    awarded: number;
    nextStreak: number;
    nextLives: number;
  }) => void;
  onRecordFormulaResult: (formulaId: string, correct: boolean, responseTimeMs: number) => void;
}

/** Per-task input state, answer evaluation and the question countdown. */
export function useTaskAnswer({
  paused,
  skipModeAction = false,
  world,
  isTimed,
  task,
  index,
  finished,
  streak,
  lives,
  recordAnswer,
  onRecordFormulaResult,
}: UseTaskAnswerParams) {
  const [phase, setPhase] = useState<SessionPhase>('question');
  const [numericInput, setNumericInput] = useState('');
  const [selectedTokens, setSelectedTokens] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [shake, setShake] = useState(false);
  const taskStartedAtRef = useRef<number>(Date.now());
  const pausedAtRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useLayoutEffect(() => {
    if (paused) pausedAtRef.current = Date.now();
    else if (pausedAtRef.current !== null) {
      taskStartedAtRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
    }
  }, [paused]);

  const triggerShake = useCallback(() => {
    setShake(true);
    setTimeout(() => setShake(false), SHAKE_DURATION_MS);
  }, []);

  const commitAnswer = useCallback(
    (correct: boolean, selectedOptionId?: string, customMessage?: string) => {
      if (paused || !task || feedback || finished || phase !== 'question') return;

      const responseTimeMs = Math.max(
        MIN_RECORDED_RESPONSE_MS,
        Date.now() - taskStartedAtRef.current,
      );
      const nextStreak = correct ? streak + 1 : 0;
      const nextLives = correct ? lives : Math.max(0, lives - 1);

      const event: TaskAnswerEvent = {
        taskId: task.id,
        formulaId: task.formulaId,
        difficulty: task.difficulty,
        responseTimeMs,
        timeLimitMs: task.timeLimitSec * 1000,
        correct,
        isBoss: task.isBoss,
        actionBonus: 0,
      };

      const breakdown = calculateTaskScore(event, nextStreak);
      const awarded = breakdown.flaggedFast ? 0 : breakdown.pointsAwarded;

      if (correct) {
        soundEngine.playCorrect(world, nextStreak);
      } else {
        soundEngine.playWrong(world);
        triggerShake();
      }

      if (task.formulaId) {
        onRecordFormulaResult(task.formulaId, correct, responseTimeMs);
      }

      recordAnswer({ event, awarded, nextStreak, nextLives });

      setFeedback({
        correct,
        points: awarded,
        flaggedFast: breakdown.flaggedFast,
        selectedOptionId,
        message: customMessage,
      });

      // Answering correctly unlocks the interactive mode action in sandbox mode.
      if (correct && !skipModeAction) {
        setPhase('mode_action');
      }
    },
    [
      task,
      paused,
      skipModeAction,
      feedback,
      finished,
      phase,
      streak,
      lives,
      world,
      onRecordFormulaResult,
      recordAnswer,
      triggerShake,
    ],
  );

  const handleTimeout = useCallback(() => {
    commitAnswer(false, undefined, TIMEOUT_MESSAGE);
  }, [commitAnswer]);

  // Countdown pauses during the mode action so the player can focus on it.
  const {
    timeLeftMs,
    reset: resetTimer,
    applyPenalty,
  } = useQuestionTimer({
    initialLimitSec: task?.timeLimitSec ?? DEFAULT_TASK_TIME_LIMIT_SEC,
    active: !paused && isTimed && Boolean(task) && !feedback && !finished && phase === 'question',
    onExpire: handleTimeout,
  });

  // Reset per-task state when moving to the next task.
  useLayoutEffect(() => {
    if (!task || finished) return;
    setPhase('question');
    setNumericInput('');
    setSelectedTokens([]);
    setFeedback(null);
    resetTimer(task.timeLimitSec);
    taskStartedAtRef.current = Date.now();
  }, [index, task, finished, resetTimer]);

  useEffect(() => {
    if (
      !paused &&
      phase === 'question' &&
      task?.kind === 'terminal_ddos' &&
      !feedback &&
      !finished
    ) {
      inputRef.current?.focus();
    }
  }, [paused, phase, task, feedback, finished]);

  const handleSelectOption = useCallback(
    (optionId: string) => {
      if (!task || feedback || phase !== 'question') return;
      commitAnswer(optionId === task.correctOptionId, optionId);
    },
    [task, feedback, phase, commitAnswer],
  );

  const handleSubmitNumeric = useCallback(
    (e?: FormEvent) => {
      if (e) e.preventDefault();
      if (!task || feedback || !numericInput.trim() || phase !== 'question') return;
      const matched = isNumericMatch(numericInput, task.expectedNumeric ?? '');
      if (matched) {
        commitAnswer(true);
      } else if (
        task.kind === 'sapper_keypad' &&
        isTimed &&
        timeLeftMs > KEYPAD_PENALTY_MIN_REMAINING_MS
      ) {
        soundEngine.playWrong('sapper');
        triggerShake();
        applyPenalty(KEYPAD_PENALTY_MS, KEYPAD_PENALTY_FLOOR_MS);
        setNumericInput('');
      } else {
        commitAnswer(false, undefined, `Очікувана відповідь: ${task.expectedNumeric}`);
      }
    },
    [
      task,
      feedback,
      numericInput,
      phase,
      commitAnswer,
      isTimed,
      timeLeftMs,
      triggerShake,
      applyPenalty,
    ],
  );

  const handleSubmitTokens = useCallback(() => {
    if (!task || feedback || !task.tokens || !task.correctSequence || phase !== 'question') return;
    const { tokens, correctSequence: target } = task;
    const chosen = selectedTokens.map((i) => tokens[i]);
    let isMatch = false;
    if (task.orderMatters) {
      isMatch = chosen.length === target.length && chosen.every((t, idx) => t === target[idx]);
    } else {
      const a = [...chosen].sort();
      const b = [...target].sort();
      isMatch = a.length === b.length && a.every((t, idx) => t === b[idx]);
    }
    commitAnswer(isMatch);
  }, [task, feedback, selectedTokens, phase, commitAnswer]);

  const handleInterrogationChoice = useCallback(
    (playerSaysLie: boolean) => {
      if (!task || feedback || phase !== 'question') return;
      const correct = playerSaysLie === Boolean(task.isLie);
      commitAnswer(correct, playerSaysLie ? 'lie' : 'truth');
    },
    [task, feedback, phase, commitAnswer],
  );

  const addToken = useCallback((tokenIndex: number) => {
    soundEngine.playClick();
    setSelectedTokens((prev) => [...prev, tokenIndex]);
  }, []);

  const removeToken = useCallback((position: number) => {
    soundEngine.playClick();
    setSelectedTokens((prev) => prev.filter((_, p) => p !== position));
  }, []);

  const clearTokens = useCallback(() => setSelectedTokens([]), []);

  const appendKey = useCallback((key: string) => {
    soundEngine.playClick();
    setNumericInput((v) => v + key);
  }, []);

  const eraseKey = useCallback(() => setNumericInput((v) => v.slice(0, -1)), []);

  return {
    phase,
    feedback,
    shake,
    timeLeftMs,
    numericInput,
    setNumericInput,
    selectedTokens,
    inputRef,
    handleSelectOption,
    handleSubmitNumeric,
    handleSubmitTokens,
    handleInterrogationChoice,
    addToken,
    removeToken,
    clearTokens,
    appendKey,
    eraseKey,
  };
}
