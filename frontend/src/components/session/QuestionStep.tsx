import React, { type FormEvent, type RefObject } from 'react';
import { Sparkles } from 'lucide-react';
import type { GameTask, WorldMode } from '../../types/curriculum';
import { MathConditions, MathFormula } from '../MathFormula';
import { AnswerOptions } from './AnswerOptions';
import { InterrogationChoice } from './InterrogationChoice';
import { NumericAnswer } from './NumericAnswer';
import { TokenAssembler } from './TokenAssembler';
import type { AnswerFeedback } from './types';
import { WrongAnswerFeedback } from './WrongAnswerFeedback';
import type { WorldTheme } from './worldThemes';

interface QuestionStepProps {
  world: WorldMode;
  theme: WorldTheme;
  task: GameTask;
  feedback: AnswerFeedback | null;
  selectedTokens: number[];
  numericInput: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onSelectOption: (optionId: string) => void;
  onAddToken: (tokenIndex: number) => void;
  onRemoveToken: (position: number) => void;
  onClearTokens: () => void;
  onSubmitTokens: () => void;
  onNumericChange: (value: string) => void;
  onKeyPress: (key: string) => void;
  onErase: () => void;
  onSubmitNumeric: (e: FormEvent) => void;
  onInterrogationChoice: (playerSaysLie: boolean) => void;
  onNext: () => void;
}

/** Step 1: the formula question and the answer mechanic matching the task kind. */
export const QuestionStep: React.FC<QuestionStepProps> = ({
  world,
  theme,
  task,
  feedback,
  selectedTokens,
  numericInput,
  inputRef,
  onSelectOption,
  onAddToken,
  onRemoveToken,
  onClearTokens,
  onSubmitTokens,
  onNumericChange,
  onKeyPress,
  onErase,
  onSubmitNumeric,
  onInterrogationChoice,
  onNext,
}) => {
  const locked = Boolean(feedback);

  return (
    <>
      <div className="mt-5">
        <h2 className="font-serif text-2xl font-bold leading-snug sm:text-3xl">{task.title}</h2>
        <p className={`mt-2 text-sm leading-relaxed sm:text-base ${theme.textMuted}`}>
          {task.questionText}
        </p>
      </div>

      {task.lhsLatex && (
        <div className="mt-5 rounded-xl border border-current/15 bg-black/15 px-4 py-4 text-center text-xl sm:text-2xl">
          <MathFormula latex={task.lhsLatex} displayMode />
        </div>
      )}

      {task.conditionLatex && (
        <div className={`mt-3 text-center text-sm sm:text-base ${theme.textMuted}`}>
          <span className="mr-2 font-bold">Умови:</span>
          <MathConditions latex={task.conditionLatex} />
        </div>
      )}

      {task.formulaLatex && task.kind === 'alchemist_valve' && (
        <div className="mt-5 rounded-xl border border-amber-500/30 bg-black/25 p-5 text-center">
          <div className="text-xl sm:text-2xl">
            <MathFormula latex={task.formulaLatex} displayMode />
          </div>
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/15 px-3.5 py-1.5 text-xs font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Вентиль: {task.valveChange}
          </div>
        </div>
      )}

      {task.options && (
        <div className="min-w-0 [&>div]:grid-cols-1 [&>div>button]:min-w-0 sm:[&>div]:grid-cols-2">
          <AnswerOptions
            world={world}
            theme={theme}
            options={task.options}
            correctOptionId={task.correctOptionId}
            feedback={feedback}
            onSelect={onSelectOption}
          />
        </div>
      )}

      {(task.kind === 'assemble' || task.kind === 'alchemist_crucible') && task.tokens && (
        <TokenAssembler
          theme={theme}
          kind={task.kind}
          tokens={task.tokens}
          selectedTokens={selectedTokens}
          locked={locked}
          onAdd={onAddToken}
          onRemove={onRemoveToken}
          onClear={onClearTokens}
          onSubmit={onSubmitTokens}
        />
      )}

      {(task.kind === 'terminal_ddos' || task.kind === 'sapper_keypad') && (
        <NumericAnswer
          theme={theme}
          promptLatex={task.numericPromptLatex}
          showKeypad={task.kind === 'sapper_keypad'}
          value={numericInput}
          locked={locked}
          inputRef={inputRef}
          onChange={onNumericChange}
          onKeyPress={onKeyPress}
          onErase={onErase}
          onSubmit={onSubmitNumeric}
        />
      )}

      {task.kind === 'bureau_interrogation' && (
        <InterrogationChoice
          statement={task.suspectStatement}
          formulaLatex={task.suspectFormulaLatex}
          locked={locked}
          onChoose={onInterrogationChoice}
        />
      )}

      {feedback && !feedback.correct && (
        <WrongAnswerFeedback
          world={world}
          theme={theme}
          message={feedback.message}
          answerDisplayLatex={task.answerDisplayLatex}
          explanation={task.explanation}
          onNext={onNext}
        />
      )}
    </>
  );
};
