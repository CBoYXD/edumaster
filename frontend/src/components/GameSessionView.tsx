import React from 'react';
import { WORLD_MAP } from '../data/topics';
import type { GameTask, SessionType, TaskAnswerEvent, WorldMode } from '../types/curriculum';
import { ProgressTimerBar } from './session/ProgressTimerBar';
import { QuestionStep } from './session/QuestionStep';
import { SessionHud } from './session/SessionHud';
import { SessionResults } from './session/SessionResults';
import { TaskCard } from './session/TaskCard';
import { useSessionBodyState } from './session/useSessionBodyState';
import { useSessionCompletion } from './session/useSessionCompletion';
import { useSessionKeyboard } from './session/useSessionKeyboard';
import { useSessionProgress } from './session/useSessionProgress';
import { useTaskAnswer } from './session/useTaskAnswer';
import { WORLD_THEMES } from './session/worldThemes';

interface GameSessionViewProps {
  paused: boolean;
  world: WorldMode;
  sessionType: SessionType;
  tasks: GameTask[];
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

/** Study SRS formula self-check session (no offline points or trial mode actions). */
export const GameSessionView: React.FC<GameSessionViewProps> = ({
  paused,
  world,
  sessionType,
  tasks,
  onRecordFormulaResult,
  onSessionComplete,
  onExit,
  onOpenDuels,
  onPlayAgain,
}) => {
  const theme = WORLD_THEMES[world];
  const worldCfg = WORLD_MAP[world];

  const progress = useSessionProgress(sessionType, tasks.length);
  const { index, events, streak, bestStreak, lives, finished, summary } = progress;
  const { advanceToNext } = progress;
  const currentTask = tasks[index];

  const answer = useTaskAnswer({
    world,
    paused,
    skipModeAction: true,
    isTimed: false,
    task: currentTask,
    index,
    finished,
    streak,
    lives,
    recordAnswer: progress.recordAnswer,
    onRecordFormulaResult,
  });
  const { phase, feedback } = answer;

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

  const isPractice = sessionType === 'practice';

  if (finished) {
    return (
      <SessionResults
        theme={theme}
        correctCount={summary.correctCount}
        answeredCount={events.length}
        bestStreak={bestStreak}
        isPractice={isPractice}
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
          index={index}
          taskCount={tasks.length}
          streak={streak}
          isPractice={isPractice}
          onExit={onExit}
        />

        <ProgressTimerBar
          index={index}
          taskCount={tasks.length}
          accentHex={worldCfg.accentHex}
          showTimer={false}
          timeLeftMs={answer.timeLeftMs}
          timeLimitSec={currentTask.timeLimitSec}
        />

        <TaskCard
          theme={theme}
          phase={phase}
          shake={answer.shake}
          actionVerb={worldCfg.actionVerb}
          difficulty={currentTask.difficulty}
          showStepTwo={false}
          isPractice={isPractice}
        >
          <QuestionStep
            world={world}
            theme={theme}
            task={currentTask}
            feedback={feedback}
            selectedTokens={answer.selectedTokens}
            numericInput={answer.numericInput}
            inputRef={answer.inputRef}
            isPractice={isPractice}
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
        </TaskCard>
      </div>
    </div>
  );
};
