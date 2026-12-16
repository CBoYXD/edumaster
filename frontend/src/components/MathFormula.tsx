import React, { useMemo } from 'react';
import katex from 'katex';
import { splitConditionLatex, splitDisplayLatex } from '../engine/conditionLatex';

export { splitConditionLatex } from '../engine/conditionLatex';

interface MathFormulaProps {
  latex: string;
  visualLatex?: string;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = React.memo(
  ({ latex, visualLatex, displayMode = false, className = '' }) => {
    const htmlParts = useMemo(() => {
      const shown = visualLatex ?? latex;
      const parts = displayMode ? splitDisplayLatex(shown) : [shown];
      return parts.map(part => {
        try {
          return katex.renderToString(part, {
            displayMode,
            throwOnError: false,
            strict: false,
            trust: false,
          });
        } catch {
          return part;
        }
      });
    }, [latex, visualLatex, displayMode]);

    const fullMathml = useMemo(() => {
      if (htmlParts.length <= 1 && (!visualLatex || visualLatex === latex)) return '';
      try {
        return katex.renderToString(latex, {
          displayMode: true,
          output: 'mathml',
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return '';
      }
    }, [latex, visualLatex, htmlParts]);

    if (htmlParts.length > 1 || (visualLatex && visualLatex !== latex)) {
      return (
        <span className={`inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 ${className}`}>
          <span className="sr-only" dangerouslySetInnerHTML={{ __html: fullMathml }} />
          <span aria-hidden="true" className="contents">
            {htmlParts.map((html, index) => (
              <span key={index} data-formula-segment className="max-w-full overflow-x-auto overflow-y-hidden px-[3px]" dangerouslySetInnerHTML={{ __html: html }} />
            ))}
          </span>
        </span>
      );
    }

    return (
      <span
        data-formula-segment
        className={`inline-block align-middle max-w-full overflow-x-auto overflow-y-hidden pr-[3px] ${className}`}
        dangerouslySetInnerHTML={{ __html: htmlParts[0] ?? '' }}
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
