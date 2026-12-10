import React from 'react';
import { MathFormula } from '../MathFormula';

interface InterrogationChoiceProps {
  statement?: string;
  formulaLatex?: string;
  locked: boolean;
  /** Called with true when the player says the suspect lies. */
  onChoose: (playerSaysLie: boolean) => void;
}

/** Bureau interrogation mechanic: truth or lie. */
export const InterrogationChoice: React.FC<InterrogationChoiceProps> = ({
  statement,
  formulaLatex,
  locked,
  onChoose,
}) => (
  <div className="mt-4 space-y-4">
    <blockquote className="ui-card p-4 font-serif text-lg italic leading-relaxed">
      {statement}
    </blockquote>
    {formulaLatex && (
      <div className="ui-formula ui-formula-wrap px-4 py-3 text-center text-lg">
        <MathFormula latex={formulaLatex} />
      </div>
    )}
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        disabled={locked}
        onClick={() => onChoose(false)}
        className="ui-btn ui-btn-secondary min-h-14 !text-base uppercase"
      >
        Правда
      </button>
      <button
        type="button"
        disabled={locked}
        onClick={() => onChoose(true)}
        className="ui-btn ui-btn-secondary min-h-14 !border-bad !text-base uppercase"
      >
        Брехня!
      </button>
    </div>
  </div>
);
