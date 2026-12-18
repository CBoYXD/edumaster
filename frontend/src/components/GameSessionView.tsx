import React, { useLayoutEffect, useMemo, useState } from 'react';
import { PlayArena } from './modes/PlayArena';
import { createBombHardware, createTerminalNetwork } from '../engine/modeActions';
import { ModeActionPanel, type ModeActionResult } from './ModeActionPanel';
import { FitFormula } from './FitFormula';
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
  modeSeed?: number;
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

/** Solo mode actions are optional and never change online ratings. */
export const GameSessionView: React.FC<GameSessionViewProps> = ({
  paused,
  world,
  sessionType,
  tasks,
  modeSeed,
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

  const interactive = modeSeed !== undefined;

  const bombState = useMemo(
    () => createBombHardware((modeSeed ?? 0) + index, tasks.length),
    [modeSeed, index, tasks.length],
  );
  const [terminalState, setTerminalState] = useState(createTerminalNetwork);
  const completeAction = (outcome: ModeActionResult) => {
    progress.applyActionBonus(outcome.bonusPoints);
    if (outcome.terminalLogLine) {
      setTerminalState((prev) => ({
        ...prev,
        firewallIntegrity: Math.max(
          0,
          prev.firewallIntegrity - (outcome.terminalIntegrityDrop ?? 0),
        ),
        logs: prev.logs.concat(outcome.terminalLogLine!),
      }));
    }
  };
  const answer = useTaskAnswer({
    world,
    paused,
    skipModeAction: !interactive,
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

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [index, phase, finished]);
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
        modeScore={interactive ? summary.actionBonusTotal : undefined}
        bestStreak={bestStreak}
        isPractice={isPractice}
        onExit={onExit}
        onOpenDuels={onOpenDuels}
        onPlayAgain={onPlayAgain}
      />
    );
  }

  if (!currentTask) return null;

  const question =
    phase === 'question' ? (
      <TaskCard
        theme={theme}
        phase={phase}
        shake={answer.shake}
        actionVerb={worldCfg.actionVerb}
        difficulty={currentTask.difficulty}
        showStepTwo={interactive}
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
    ) : null;
  const progressBar = (
    <ProgressTimerBar
      index={index}
      taskCount={tasks.length}
      accentHex={worldCfg.accentHex}
      showTimer={false}
      timeLeftMs={answer.timeLeftMs}
      timeLimitSec={currentTask.timeLimitSec}
    />
  );
  return (
    <div
      data-testid="game-session-stage"
      data-world={world}
      data-phase={phase}
      className={interactive ? 'arena-host' : theme.pageBg}
    >
      {modeSeed !== undefined ? (
        <PlayArena
          key={index}
          mode={world}
          score={summary.actionBonusTotal}
          paused={paused}
          allowSkip
          label={String(index + 1) + ' / ' + tasks.length}
          onNext={() => advanceToNext(lives)}
          onExit={onExit}
          nextLabel={index + 1 === tasks.length ? 'Результати' : 'Наступна формула'}
          onResult={completeAction}
          question={
            question && (
              <>
                <div className="arena-progress">
                  <span>
                    Завдання{' '}
                    <strong>
                      {index + 1}/{tasks.length}
                    </strong>
                  </span>
                  <span>
                    Серія <strong>{streak}</strong>
                  </span>
                </div>
                {progressBar}
                {question}
              </>
            )
          }
          menu={
            question ? (
              <p>
                Дайте правильну відповідь, щоб перейти до 3D-завдання. Бали цієї гри не змінюють
                рейтинг.
              </p>
            ) : (
              <>
                <strong className="text-emerald-300">Правильно! · Пояснення</strong>
                {currentTask.answerDisplayLatex && (
                  <FitFormula latex={currentTask.answerDisplayLatex} displayMode />
                )}
                <p>{currentTask.explanation}</p>
              </>
            )
          }
        >
          <ModeActionPanel
            paused={paused || Boolean(question)}
            seed={modeSeed}
            roundIndex={index}
            world={world}
            bombState={bombState}
            terminalState={terminalState}
          />
        </PlayArena>
      ) : (
        <div className="mx-auto max-w-4xl">
          <SessionHud
            index={index}
            taskCount={tasks.length}
            streak={streak}
            isPractice={isPractice}
            onExit={onExit}
          />
          {progressBar}
          {question}
        </div>
      )}
    </div>
  );
};
