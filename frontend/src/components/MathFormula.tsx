import React, { useMemo } from 'react';
import katex from 'katex';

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

/** Allow condition clauses to wrap without splitting a LaTeX group or changing the formula. */
export function splitConditionLatex(latex: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let delimiters = 0;
  let start = 0;
  for (let i = 0; i < latex.length; i++) {
    if (/^\\left(?![a-zA-Z])/.test(latex.slice(i))) {
      delimiters++;
    } else if (/^\\right(?![a-zA-Z])/.test(latex.slice(i))) {
      delimiters--;
    } else if (latex[i] === '\\' && (latex[i + 1] === '{' || latex[i + 1] === '}')) {
      i++;
    } else if (latex[i] === '{') {
      depth++;
    } else if (latex[i] === '}') {
      depth--;
    } else if (depth === 0 && delimiters === 0 && (latex[i] === ',' || latex[i] === ';')) {
      let next = i + 1;
      while (latex[next] === ' ') next++;
      if (latex.slice(next, next + 2) === '\\;') {
        parts.push(latex.slice(start, i + 1).trim());
        start = next + 2;
        i = next + 1;
      }
    }
  }
  const rest = latex.slice(start).trim();
  if (rest) parts.push(rest);
  return parts;
}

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
