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
  <div className="mt-6 space-y-5">
    <blockquote className="rounded-xl border border-[#D6C6AE] bg-white p-5 font-serif text-lg italic leading-relaxed text-stone-900 shadow-2xs">
      {statement}
    </blockquote>
    {formulaLatex && (
      <div className="rounded-lg border border-[#D6C6AE] bg-white/70 px-4 py-3 text-center text-lg text-stone-800">
        <MathFormula latex={formulaLatex} />
      </div>
    )}
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        disabled={locked}
        onClick={() => onChoose(false)}
        className="rounded-xl border-2 border-emerald-700 bg-emerald-700 py-3.5 text-base font-bold uppercase tracking-wider text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        Правда
      </button>
      <button
        type="button"
        disabled={locked}
        onClick={() => onChoose(true)}
        className="rounded-xl border-2 border-red-700 bg-red-700 py-3.5 text-base font-bold uppercase tracking-wider text-white hover:bg-red-800 disabled:opacity-50"
      >
        Брехня!
      </button>
    </div>
  </div>
);
