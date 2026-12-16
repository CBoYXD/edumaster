import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { WORLD_MAP } from '../data/topics';
import type {
  GameTask,
  ModeDifficulty,
  SessionType,
  TaskAnswerEvent,
  WorldMode,
} from '../types/curriculum';
import type { ModeActionResult } from './ModeActionPanel';
import { ActionToast } from './session/ActionToast';
import { BossBanner } from './session/BossBanner';
import { ModeActionStep } from './session/ModeActionStep';
import { ProgressTimerBar } from './session/ProgressTimerBar';
import { QuestionStep } from './session/QuestionStep';
import { SessionHud } from './session/SessionHud';
import { SessionResults } from './session/SessionResults';
import { TaskCard } from './session/TaskCard';
import { useBossBanner } from './session/useBossBanner';
import { useModeState } from './session/useModeState';
import { useSessionBodyState } from './session/useSessionBodyState';
import { useSessionCompletion } from './session/useSessionCompletion';
import { useSessionKeyboard } from './session/useSessionKeyboard';
import { useSessionProgress } from './session/useSessionProgress';
import { useTaskAnswer } from './session/useTaskAnswer';
import { WORLD_THEMES } from './session/worldThemes';
import { WorldStatusStrip } from './session/WorldStatusStrip';

interface GameSessionViewProps {
  paused: boolean;
  sessionKind: 'study' | 'sandbox';
  world: WorldMode;
  difficulty?: ModeDifficulty;
  sessionType: SessionType;
  tasks: GameTask[];
  seed: number;
  onRecordFormulaResult: (formulaId: string, correct: boolean, responseTimeMs: number) => void;
  onSessionComplete: (
    events: TaskAnswerEvent[],
    totalScore: number,
    actionBonusTotal: number,
  ) => void;
  onExit: () => void;
  onOpenDuels: () => void;
  onPlayAgain: () => void;
}

export const GameSessionView: React.FC<GameSessionViewProps> = ({
  paused,
  sessionKind,
  world,
  difficulty = 'medium',
  sessionType,
  tasks,
  seed,
  onRecordFormulaResult,
  onSessionComplete,
  onExit,
  onOpenDuels,
  onPlayAgain,
}) => {
  const theme = WORLD_THEMES[world];
  const worldCfg = WORLD_MAP[world];
  const isTimed = sessionKind === 'sandbox' && sessionType !== 'training';

  const progress = useSessionProgress(sessionType, tasks.length);
  const { index, events, streak, bestStreak, lives, finished, summary, finish } = progress;
  const { advanceToNext, applyActionBonus } = progress;
  const currentTask = tasks[index];

  const mode = useModeState({
    world,
    seed,
    taskCount: tasks.length,
    bombCountdownActive:
      sessionKind === 'sandbox' && world === 'sapper' && isTimed && !finished && !paused,
    onBombTimerExpired: finish,
  });
  const { applyModeAction } = mode;

  const answer = useTaskAnswer({
    world,
    paused,
    skipModeAction: sessionKind === 'study' || world === 'classic',
    isTimed,
    task: currentTask,
    index,
    finished,
    streak,
    lives,
    recordAnswer: progress.recordAnswer,
    onRecordFormulaResult,
  });
  const { phase, feedback } = answer;

  const bossBannerVisible = useBossBanner(tasks, index, finished);

  useSessionBodyState(finished);
  useSessionCompletion({
    finished,
    events,
    summary,
    onSessionComplete,
  });
  useSessionKeyboard({
    paused,
    finished,
    phase,
    feedback,
    task: currentTask,
    lives,
    onExit,
    advanceToNext,
    onSelectOption: answer.handleSelectOption,
  });

  // Runs after the player completes the interactive mode action.
  const handleModeActionComplete = useCallback(
    (result: ModeActionResult) => {
      const bombDetonated = applyModeAction(result);
      applyActionBonus(result.bonusPoints);

      if (bombDetonated && isTimed) {
        finish();
        return;
      }

      advanceToNext(lives);
    },
    [applyModeAction, applyActionBonus, isTimed, finish, advanceToNext, lives],
  );

  // An action may have scheduled its completion just before the battle appeared.
  const pendingAction = useRef<ModeActionResult | null>(null);
  const pausedRef = useRef(paused);
  useLayoutEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const completeVisibleAction = useCallback(
    (result: ModeActionResult) => {
      if (pausedRef.current) pendingAction.current = result;
      else handleModeActionComplete(result);
    },
    [handleModeActionComplete],
  );
  useEffect(() => {
    if (!paused && pendingAction.current) {
      const result = pendingAction.current;
      pendingAction.current = null;
      handleModeActionComplete(result);
    }
  }, [paused, handleModeActionComplete]);

  if (finished) {
    return (
      <SessionResults
        world={world}
        worldCfg={worldCfg}
        theme={theme}
        sessionKind={sessionKind}
        correctCount={summary.correctCount}
        answeredCount={events.length}
        bestStreak={bestStreak}
        bombState={mode.bombState}
        towerFloorCount={mode.towerFloors.length}
        treasureBank={mode.treasureBank}
        modeActionsDone={mode.modeActionsDone}
        onExit={onExit}
        onOpenDuels={onOpenDuels}
        onPlayAgain={onPlayAgain}
      />
    );
  }

  if (!currentTask) return null;

  return (
    <div
      data-testid="game-session-stage"
      data-world={world}
      data-phase={phase}
      className={theme.pageBg}
    >
      <div className="mx-auto max-w-4xl">
        <SessionHud
          worldName={worldCfg.name}
          sessionKind={sessionKind}
          index={index}
          taskCount={tasks.length}
          showLives={sessionKind === 'sandbox' && sessionType === 'survival'}
          lives={lives}
          streak={streak}
          onExit={onExit}
        />

        {sessionKind === 'sandbox' && (
          <WorldStatusStrip
            world={world}
            bombState={mode.bombState}
            terminalState={mode.terminalState}
            towerFloors={mode.towerFloors}
            treasureBank={mode.treasureBank}
            modeActionsDone={mode.modeActionsDone}
          />
        )}

        {sessionKind === 'sandbox' && mode.lastActionBanner && phase === 'question' && (
          <ActionToast text={mode.lastActionBanner} />
        )}

        {sessionKind === 'sandbox' && (bossBannerVisible || currentTask.isBoss) && <BossBanner />}

        <ProgressTimerBar
          index={index}
          taskCount={tasks.length}
          accentHex={worldCfg.accentHex}
          showTimer={isTimed && phase === 'question'}
          timeLeftMs={answer.timeLeftMs}
          timeLimitSec={currentTask.timeLimitSec}
        />

        <TaskCard
          theme={theme}
          phase={phase}
          shake={answer.shake}
          actionVerb={worldCfg.actionVerb}
          difficulty={currentTask.difficulty}
          showStepTwo={sessionKind === 'sandbox' && world !== 'classic'}
        >
          {phase === 'mode_action' ? (
            <ModeActionStep
              paused={paused}
              world={world}
              worldName={worldCfg.name}
              difficulty={difficulty}
              index={index}
              seed={seed}
              bombState={mode.bombState}
              terminalState={mode.terminalState}
              towerFloors={mode.towerFloors}
              onComplete={completeVisibleAction}
            />
          ) : (
            <QuestionStep
              world={world}
              theme={theme}
              task={currentTask}
              feedback={feedback}
              selectedTokens={answer.selectedTokens}
              numericInput={answer.numericInput}
              inputRef={answer.inputRef}
              onSelectOption={answer.handleSelectOption}
              onAddToken={answer.addToken}
              onRemoveToken={answer.removeToken}
              onClearTokens={answer.clearTokens}
              onSubmitTokens={answer.handleSubmitTokens}
              onNumericChange={answer.setNumericInput}
              onKeyPress={answer.appendKey}
              onErase={answer.eraseKey}
              onSubmitNumeric={answer.handleSubmitNumeric}
              onInterrogationChoice={answer.handleInterrogationChoice}
              onNext={() => advanceToNext(lives)}
            />
          )}
        </TaskCard>
      </div>
    </div>
  );
};
