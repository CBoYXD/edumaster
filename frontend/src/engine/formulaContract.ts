import type { FormulaRelation, FormulaSeed } from '../types/curriculum';

/** Relation commands that join two sides of a statement. A bare `=` is handled separately. */
const CONNECTOR_COMMANDS = [
  '\\iff',
  '\\Leftrightarrow',
  '\\Rightarrow',
  '\\Leftarrow',
  '\\geq',
  '\\ge',
  '\\leq',
  '\\le',
  '\\perp',
  '\\parallel',
];

/** Connector symbols that sit outside every brace group, in reading order. */
export function topLevelConnectors(latex: string): string[] {
  const found: string[] = [];
  let depth = 0;
  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i];
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && ch === '=') {
      found.push('=');
    } else if (depth === 0 && ch === '\\') {
      const cmd = /^\\[A-Za-z]+/.exec(latex.slice(i))?.[0];
      if (cmd && CONNECTOR_COMMANDS.includes(cmd)) found.push(cmd);
      if (cmd) i += cmd.length - 1;
    }
  }
  return found;
}

/** True when the latex states only equalities at top level (one or a chain of `=`). */
function isEqualityOnly(latex: string): boolean {
  const connectors = topLevelConnectors(latex);
  return connectors.length > 0 && connectors.every((c) => c === '=');
}

/**
 * Relation used when a card has no explicit `relation`. `=` is drawn only when every top-level
 * connector in the latex is `=` (a single equation or a chain). Anything else yields a standalone
 * statement with no connector, so the generator never draws an `=` the source does not state.
 */
export function inferRelation(latex: string): FormulaRelation {
  if (isEqualityOnly(latex)) return { kind: 'equality', connector: '=' };
  return { kind: 'standalone', connector: null };
}

export function resolveRelation(seed: Pick<FormulaSeed, 'latex' | 'relation'>): FormulaRelation {
  return seed.relation ?? inferRelation(seed.latex);
}

/** Premise plus connector shown before the answer area, or `undefined` when nothing is drawn. */
export function premiseLatex(seed: FormulaSeed): string | undefined {
  const rel = resolveRelation(seed);
  if (rel.connector === null) return undefined;
  return `${seed.lhs} ${rel.connector}`;
}

function stripFormatting(latex: string): string {
  return latex
    // Text inside subscripts names physical quantities (e.g. useful and total work),
    // so removing it can collapse different answers into the same key.
    .replace(/\\text\{([^}]*)\}/g, '{$1}')
    .replace(/\\(?:left|right|displaystyle)(?![A-Za-z])/g, '')
    .replace(/\\quad(?![A-Za-z])/g, '')
    .replace(/\\[,;:!]/g, '')
    .replace(/\\cdot(?![A-Za-z])/g, '*')
    .replace(/\s+/g, '');
}

/** Sorts the top-level `+` terms of one side, so reordered sums compare equal. */
function sortSumTerms(side: string): string {
  const terms: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of side) {
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    if (ch === '}' || ch === ')' || ch === ']') depth--;
    if (ch === '+' && depth === 0) {
      terms.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  terms.push(current);
  return terms.sort().join('+');
}

/**
 * Text key for a statement: formatting removed, sums sorted per side. This is a secondary guard
 * against aliases. Answer families remain the authority; a CAS is out of scope.
 */
export function answerKey(latex: string): string {
  return stripFormatting(latex).split('=').map(sortSumTerms).join('=');
}

/** Text used to detect a token or connector in its latex, ignoring spacing and spacing commands. */
function copyKey(text: string): string {
  return text.replace(/\s+/g, '').replace(/\\[,;:!]/g, '').replace(/\\quad(?![A-Za-z])/g, '');
}

/** Whether two cards state the same answer: same card, same family, or the same statement text. */
export function sameAnswer(a: FormulaSeed, b: FormulaSeed): boolean {
  if (a.id === b.id) return true;
  if (a.answerFamily !== undefined && a.answerFamily === b.answerFamily) return true;
  return answerKey(a.latex) === answerKey(b.latex);
}

/**
 * A candidate may be a distractor for a target only if it is neither the target's answer nor a
 * correct alias of it, and it does not duplicate the target's authored wrong statement.
 */
export function isDistractorCandidate(target: FormulaSeed, candidate: FormulaSeed): boolean {
  if (sameAnswer(target, candidate)) return false;
  // A different true identity for the same left-hand quantity can also answer the prompt
  // under a narrower set of assumptions. Exclude it unless choices are curated explicitly.
  if (target.lhs && candidate.lhs && answerKey(target.lhs) === answerKey(candidate.lhs)) return false;
  return answerKey(candidate.latex) !== answerKey(target.wrongLatex);
}

export type FormulaIssueCode =
  | 'duplicate-id'
  | 'empty-result'
  | 'relation-implicit'
  | 'connector-not-in-latex'
  | 'token-not-in-latex'
  | 'dimension-mismatch';

export interface FormulaIssue {
  formulaId: string;
  code: FormulaIssueCode;
  detail: string;
}

/**
 * Validation contract for catalog cards. Returns every issue; it does not throw, so callers can
 * compare against a ledger of acknowledged open issues.
 */
export function validateFormulaSeeds(seeds: readonly FormulaSeed[]): FormulaIssue[] {
  const issues: FormulaIssue[] = [];
  const seen = new Set<string>();

  for (const seed of seeds) {
    const push = (code: FormulaIssueCode, detail: string) =>
      issues.push({ formulaId: seed.id, code, detail });

    if (seen.has(seed.id)) push('duplicate-id', seed.id);
    seen.add(seed.id);

    if (seed.rhsTokens.length === 0) push('empty-result', 'rhsTokens is empty');

    const latexCopy = copyKey(seed.latex);
    if (seed.relation === undefined) {
      if (!isEqualityOnly(seed.latex)) {
        const connectors = topLevelConnectors(seed.latex);
        push('relation-implicit', `top-level connectors: ${connectors.join(' ') || 'none'}`);
      }
    } else if (seed.relation.connector !== null) {
      if (!latexCopy.includes(copyKey(seed.relation.connector))) {
        push('connector-not-in-latex', seed.relation.connector);
      }
    } else if (seed.relation.kind !== 'standalone') {
      push('relation-implicit', `kind ${seed.relation.kind} needs a connector`);
    }

    for (const token of seed.rhsTokens) {
      if (!latexCopy.includes(copyKey(token))) push('token-not-in-latex', token);
      if (seed.dimension !== undefined) {
        const coords = token.split(/(?<!\\);/).length;
        if (coords > 1 && coords !== seed.dimension) {
          push('dimension-mismatch', `${coords} coordinates in "${token}", dimension ${seed.dimension}`);
        }
      }
    }
  }

  return issues;
}
