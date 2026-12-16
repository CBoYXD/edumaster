import React, { type FormEvent, type RefObject } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import type { GameTask, WorldMode } from '../../types/curriculum';
import { FitFormula } from '../FitFormula';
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
  isPractice?: boolean;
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
  isPractice = false,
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
      <div className="mt-4">
        {/* Never uppercased: titles carry symbols such as «sin α» where case matters. */}
        <h2 className="ui-title text-2xl normal-case sm:text-3xl">{task.title}</h2>
        <p className={`mt-2 text-[15px] leading-relaxed sm:text-base ${theme.textMuted}`}>
          {task.questionText}
        </p>
      </div>

      {task.lhsLatex && (
        <div className="ui-formula ui-formula-wrap mt-4 px-4 py-3 text-center text-xl sm:text-2xl">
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
        <div className="ui-formula ui-formula-wrap mt-4 p-4 text-center">
          <div className="text-xl sm:text-2xl">
            <MathFormula latex={task.formulaLatex} displayMode />
          </div>
          <div className="ui-mark mt-3 inline-flex items-center gap-2 py-1 text-[13px] font-bold">
            <Sparkles className="h-3.5 w-3.5" />
            Вентиль: {task.valveChange}
          </div>
        </div>
      )}

      {task.options && (
        <AnswerOptions
          world={world}
          theme={theme}
          options={task.options}
          correctOptionId={task.correctOptionId}
          feedback={feedback}
          onSelect={onSelectOption}
        />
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

      {feedback && feedback.correct && (
        <div
          role="status"
          className="ui-notice mt-4 border-good/60 p-3.5 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-extrabold text-good">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {isPractice ? 'Правильно! Розв’язання задачі' : 'Правильно! Формулу закріплено в SRS'}
              </span>
            </div>
            <button type="button" onClick={onNext} className="ui-btn ui-btn-primary">
              {isPractice ? 'Наступна задача' : 'Наступна формула'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {task.answerDisplayLatex && (
            <div className="ui-formula ui-formula-wrap mt-3 px-3 py-2.5 text-center text-lg">
              <FitFormula latex={task.answerDisplayLatex} displayMode />
            </div>
          )}

          {task.explanation && (
            <p className="mt-2.5 text-[13px] leading-relaxed text-ink-2 sm:text-sm">
              {task.explanation}
            </p>
          )}
        </div>
      )}
    </>
  );
};
