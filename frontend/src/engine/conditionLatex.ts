/** Split displayed clauses only at top level, keeping grouped LaTeX intact. */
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
      const separator = latex.slice(next).match(/^\\(?:;|quad(?![A-Za-z]))/);
      if (separator) {
        parts.push(latex.slice(start, i + 1).trim());
        start = next + separator[0].length;
        i = start - 1;
      }
    }
  }
  const rest = latex.slice(start).trim();
  if (rest) parts.push(rest);
  return parts;
}

/** Break independent statements and top-level relations into individually renderable pieces. */
export function splitDisplayLatex(latex: string): string[] {
  return splitConditionLatex(latex).flatMap(clause => {
    const parts: string[] = [];
    let depth = 0;
    let delimiters = 0;
    let environment = 0;
    let start = 0;
    for (let i = 0; i < clause.length; i++) {
      const marker = clause.slice(i).match(/^\\(begin|end)\{[^{}]+\}/);
      if (marker) {
        environment += marker[1] === 'begin' ? 1 : -1;
        i += marker[0].length - 1;
      } else if (/^\\left(?![a-zA-Z])/.test(clause.slice(i))) {
        delimiters++;
      } else if (/^\\right(?![a-zA-Z])/.test(clause.slice(i))) {
        delimiters--;
      } else if (clause[i] === '\\' && (clause[i + 1] === '{' || clause[i + 1] === '}')) {
        i++;
      } else if (clause[i] === '{') {
        depth++;
      } else if (clause[i] === '}') {
        depth--;
      } else if (depth === 0 && delimiters === 0 && environment === 0 &&
        (clause[i] === '=' || clause.startsWith('\\Rightarrow', i))) {
        const before = clause.slice(start, i).trim();
        if (before) {
          parts.push(before);
          start = i;
        }
        if (clause.startsWith('\\Rightarrow', i)) i += '\\Rightarrow'.length - 1;
      }
    }
    const rest = clause.slice(start).trim();
    if (rest) parts.push(rest);
    return parts;
  });
}
