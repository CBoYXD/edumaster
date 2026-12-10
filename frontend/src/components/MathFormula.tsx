import React, { useMemo } from 'react';
import katex from 'katex';
import { splitConditionLatex } from '../engine/conditionLatex';

export { splitConditionLatex } from '../engine/conditionLatex';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = React.memo(
  ({ latex, displayMode = false, className = '' }) => {
    const html = useMemo(() => {
      try {
        return katex.renderToString(latex, {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return latex;
      }
    }, [latex, displayMode]);

    return (
      <span
        className={`inline-block align-middle max-w-full overflow-x-auto ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  },
);

MathFormula.displayName = 'MathFormula';

export function MathConditions({ latex }: { latex: string }) {
  return (
    <span>
      {splitConditionLatex(latex).map((part, index) => (
        <React.Fragment key={`${index}-${part}`}>
          <MathFormula latex={part} />{' '}
        </React.Fragment>
      ))}
    </span>
  );
}
