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
