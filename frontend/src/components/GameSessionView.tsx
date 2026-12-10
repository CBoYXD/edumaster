import React, { useCallback } from 'react';
import { WORLD_MAP } from '../data/topics';
import { getComboMultiplier } from '../engine/scoring';
import type {
  GameTask,
  SessionType,
  TaskAnswerEvent,
  TeamRoomState,
  WorldMode,
} from '../types/curriculum';
import type { ModeActionResult } from './ModeActionPanel';
import { ActionToast } from './session/ActionToast';
import { BossBanner } from './session/BossBanner';
import { SESSION_TYPE_LABELS } from './session/constants';
import { ModeActionStep } from './session/ModeActionStep';
import { ProgressTimerBar } from './session/ProgressTimerBar';
import { QuestionStep } from './session/QuestionStep';
import { SessionHud } from './session/SessionHud';
import { SessionResults } from './session/SessionResults';
import { TaskCard } from './session/TaskCard';
import { TeamScoreboard } from './session/TeamScoreboard';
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
  world: WorldMode;
  sessionType: SessionType;
  tasks: GameTask[];
  seed: number;
  playerId: string;
  teamRoom?: TeamRoomState | null;
  onRecordFormulaResult: (formulaId: string, correct: boolean, responseTimeMs: number) => void;
  onTeamAnswer?: (correct: boolean, points: number) => void;
  onTeamModeAction?: (bonusPoints: number, progressDelta: number, summaryText: string) => void;
  onTeamPlayerFinished?: () => void;
  onHostEndTeamMatch?: () => void;
  onSessionComplete: (
    events: TaskAnswerEvent[],
    totalScore: number,
    actionBonusTotal: number,
  ) => void;
  onExit: () => void;
  onPlayAgain: () => void;
}

export const GameSessionView: React.FC<GameSessionViewProps> = ({
  world,
  sessionType,
  tasks,
  seed,
  playerId,
  teamRoom,
  onRecordFormulaResult,
  onTeamAnswer,
  onTeamModeAction,
  onTeamPlayerFinished,
  onHostEndTeamMatch,
  onSessionComplete,
  onExit,
  onPlayAgain,
}) => {
  const theme = WORLD_THEMES[world];
  const worldCfg = WORLD_MAP[world];
  const isTimed = sessionType !== 'training';

  const progress = useSessionProgress(sessionType, tasks.length);
  const { index, events, score, streak, lives, finished, summary, finish } = progress;
  const { advanceToNext, applyActionBonus } = progress;
  const currentTask = tasks[index];

  const mode = useModeState({
    world,
    seed,
    taskCount: tasks.length,
    bombCountdownActive: world === 'sapper' && isTimed && !finished,
    onBombTimerExpired: finish,
  });
  const { applyModeAction } = mode;

  const answer = useTaskAnswer({
    world,
    sessionType,
    isTimed,
    task: currentTask,
    index,
    finished,
    streak,
    lives,
    recordAnswer: progress.recordAnswer,
    onRecordFormulaResult,
    onTeamAnswer,
  });
  const { phase, feedback } = answer;

  const bossBannerVisible = useBossBanner(tasks, index, finished);

  useSessionBodyState(finished);
  useSessionCompletion({
    sessionType,
    teamStatus: teamRoom?.status,
    finished,
    events,
    summary,
    finish,
    onSessionComplete,
    onTeamPlayerFinished,
  });
  useSessionKeyboard({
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

      if (sessionType === 'team' && onTeamModeAction) {
        onTeamModeAction(result.bonusPoints, result.progressDelta, result.summaryText);
      }

      if (bombDetonated && isTimed) {
        finish();
        return;
      }

      advanceToNext(lives);
    },
    [
      applyModeAction,
      applyActionBonus,
      sessionType,
      onTeamModeAction,
      isTimed,
      finish,
      advanceToNext,
      lives,
    ],
  );

  if (finished) {
    return (
      <SessionResults
        world={world}
        worldCfg={worldCfg}
        theme={theme}
        sessionType={sessionType}
        summary={summary}
        answeredCount={events.length}
        teamRoom={teamRoom}
        playerId={playerId}
        bombState={mode.bombState}
        towerFloorCount={mode.towerFloors.length}
        treasureBank={mode.treasureBank}
        modeActionsDone={mode.modeActionsDone}
        onHostEndTeamMatch={onHostEndTeamMatch}
        onExit={onExit}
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
          sessionLabel={SESSION_TYPE_LABELS[sessionType]}
          index={index}
          taskCount={tasks.length}
          showLives={sessionType === 'survival'}
          lives={lives}
          combo={getComboMultiplier(streak)}
          streak={streak}
          score={score}
          onExit={onExit}
        />

        <WorldStatusStrip
          world={world}
          bombState={mode.bombState}
          terminalState={mode.terminalState}
          towerFloors={mode.towerFloors}
          treasureBank={mode.treasureBank}
          modeActionsDone={mode.modeActionsDone}
        />

        {sessionType === 'team' && teamRoom && <TeamScoreboard teamRoom={teamRoom} />}

        {mode.lastActionBanner && phase === 'question' && (
          <ActionToast text={mode.lastActionBanner} />
        )}

        {(bossBannerVisible || currentTask.isBoss) && <BossBanner />}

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
        >
          {phase === 'mode_action' ? (
            <ModeActionStep
              world={world}
              worldName={worldCfg.name}
              index={index}
              seed={seed}
              formulaPoints={feedback?.points ?? 0}
              bombState={mode.bombState}
              terminalState={mode.terminalState}
              towerFloors={mode.towerFloors}
              onComplete={handleModeActionComplete}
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
