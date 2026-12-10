import type { FormulaItem, GameTask, SessionType, SrsMap, WorldMode } from '../types/curriculum';
import { ALL_FORMULAS, getFormulasByTopics } from '../data/formulas';
import { createRng, type Rng } from './prng';
import { splitConditionLatex } from './conditionLatex';
import { getFormulaPriority } from './srs';
import { generateInterrogationCase, generateMentalMath } from './mentalMath';
import {
  answerKey,
  isDistractorCandidate,
  premiseLatex,
  resolveRelation,
} from './formulaContract';

const WIRE_COLORS = ['#EF4444', '#F59E0B', '#38BDF8', '#10B981'];
const EXTRA_TOKENS = [
  '2',
  '\\frac{1}{2}',
  '-',
  '+',
  '\\pi',
  'R^2',
  't',
  '\\sin\\alpha',
  '\\cos\\alpha',
];

/** Formula-backed task modes. Each one asks the player about a single target card. */
export type FormulaMode =
  | 'assemble'
  | 'crucible'
  | 'find_error'
  | 'terminal_patch'
  | 'sapper_wire'
  | 'treasure_quiz'
  | 'tower_quiz'
  | 'bureau_evidence'
  | 'alchemist_valve';

/** Which card field a choice option shows: the full statement or the right-hand side only. */
type OptionField = 'latex' | 'rhs';

/**
 * Candidate cards in preference order. The first three groups are shuffled eagerly, exactly as
 * before this change, so seeds keep their random stream. The cross-subject group is shuffled only
 * if the earlier groups do not supply enough eligible cards; that draw happens lazily.
 */
function* candidateOrder(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  universe: FormulaItem[] = ALL_FORMULAS,
): Generator<FormulaItem> {
  const notTarget = (f: FormulaItem) => f.id !== target.id;
  const sameSubject = pool.filter((f) => notTarget(f) && f.subject === target.subject);
  const sameTopic = sameSubject.filter((f) => f.topicId === target.topicId);
  const sameSubjectAll = universe.filter((f) => notTarget(f) && f.subject === target.subject);
  const topicDraw = rng.shuffle(sameTopic);
  const subjectDraw = rng.shuffle(sameSubject);
  const globalDraw = rng.shuffle(sameSubjectAll);
  yield* topicDraw;
  yield* subjectDraw;
  yield* globalDraw;
  const otherSubject = universe.filter((f) => f.subject !== target.subject);
  yield* rng.shuffle(otherSubject);
}

/** Eligible distractor cards for token-level assembly. */
function pickDistractorFormulas(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  count: number,
): FormulaItem[] {
  const picked: FormulaItem[] = [];
  const usedKeys = new Set<string>();
  for (const c of candidateOrder(target, pool, rng)) {
    if (picked.length >= count) break;
    if (!isDistractorCandidate(target, c)) continue;
    const key = answerKey(c.latex);
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    picked.push(c);
  }
  return picked;
}

function cardLabel(card: FormulaItem, field: OptionField): string {
  return field === 'latex' ? card.latex : card.rhsTokens.join(' ');
}

/** Right-hand side of a vetted statement, used when the statement is offered as a fragment. */
function rhsOfStatement(statement: string): string {
  const at = statement.indexOf('=');
  return at >= 0 ? statement.slice(at + 1).trim() : statement;
}

/**
 * Wrong options for a choice task. Eligible catalog cards come first, then the target's vetted
 * wrong statements when `allowVetted` is set. Labels equal to the correct option, or to the
 * target's authored wrong statement, are never returned. Returns fewer than `count` labels when no
 * eligible source remains; callers must not pad with unreviewed text. In find-error mode,
 * true alternatives include their own conditions, split into readable lines.
 */
export function pickDistractorLabels(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  count: number,
  field: OptionField,
  allowVetted: boolean,
  universe: FormulaItem[] = ALL_FORMULAS,
  includeConditions = false,
): string[] {
  const used = new Set<string>([answerKey(cardLabel(target, field))]);
  if (field === 'rhs') for (const alias of target.rhsAliases ?? []) used.add(answerKey(alias));
  if (field === 'latex') used.add(answerKey(target.wrongLatex));
  const picked: string[] = [];
  const take = (label: string, conditions?: string): void => {
    const key = answerKey(label);
    if (used.has(key)) return;
    used.add(key);
    picked.push(conditions
      ? `\\begin{gathered}${label}\\\\ \\text{за умови}\\\\ ${splitConditionLatex(conditions).join('\\\\ ')}\\end{gathered}`
      : label);
  };

  for (const c of candidateOrder(target, pool, rng, universe)) {
    if (picked.length >= count) break;
    if (isDistractorCandidate(target, c)) {
      take(cardLabel(c, field), includeConditions && field === 'latex' ? resolveRelation(c).conditions : undefined);
    }
  }
  if (allowVetted) {
    for (const vetted of target.vettedWrong ?? []) {
      if (picked.length >= count) break;
      take(field === 'latex' ? vetted : rhsOfStatement(vetted));
    }
  }
  return picked.slice(0, count);
}

/** Prompt sentence that restricts the answer when the card defines one. */
function promptFor(base: string, formula: FormulaItem): string {
  return formula.answerScope ? `${base} ${formula.answerScope}` : base;
}

function buildAssembleTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isCrucible = false,
  isBoss = false,
): GameTask {
  // The correct sequence is exactly the card's result. Nothing is inserted; the premise and
  // connector are shown as the prompt, so they are never assembled from blocks.
  const seq = [...formula.rhsTokens];
  const seqSet = new Set(seq);
  const distractors: string[] = [];

  const neighbors = pickDistractorFormulas(formula, pool, rng, 2);
  for (const n of neighbors) {
    for (const tok of n.rhsTokens) {
      if (!seqSet.has(tok) && !distractors.includes(tok) && distractors.length < 2) {
        distractors.push(tok);
      }
    }
  }
  for (const e of rng.shuffle(EXTRA_TOKENS)) {
    if (!seqSet.has(e) && !distractors.includes(e) && distractors.length < 2) {
      distractors.push(e);
    }
  }

  const allTokens = rng.shuffle([...seq, ...distractors]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: isCrucible ? 'alchemist_crucible' : 'assemble',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      isCrucible
        ? `Додайте компоненти у тигель, щоб синтезувати формулу «${formula.title}»:`
        : `Зберіть праву частину формули «${formula.title}» з блоків:`,
      formula,
    ),
    lhsLatex: premiseLatex(formula),
    conditionLatex: resolveRelation(formula).conditions,
    tokens: allTokens,
    correctSequence: seq,
    orderMatters: !isCrucible,
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 12 : 25,
  };
}

function buildFindErrorTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
): GameTask {
  // Every option besides the wrong one must be a true card, so vetted wrong statements are not used.
  const trueOthers = pickDistractorLabels(formula, pool, rng, 2, 'latex', false, ALL_FORMULAS, true);
  const options = rng.shuffle([
    { id: 'err', label: formula.wrongLatex, isLatex: true },
    { id: 'ok1', label: formula.latex, isLatex: true },
    ...trueOthers.map((label, i) => ({ id: `ok-d-${i}`, label, isLatex: true })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'find_error',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: Math.min(2.5, Number((formula.difficulty + 0.15).toFixed(2))),
    title: 'Пошук помилки у формулі',
    questionText: `Знайдіть один хибний запис. Умови нижче стосуються «${formula.title}»; інші записи мають власні умови поруч.`,
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'err',
    explanation: `${formula.errorHint} Правильно: ${formula.title}.`,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: 22,
  };
}

function buildTerminalPatchTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const correctRhs = cardLabel(formula, 'rhs');
  const distractors = pickDistractorLabels(formula, pool, rng, 3, 'rhs', true);
  const options = rng.shuffle([
    { id: 'correct', label: correctRhs, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);
  const premise = premiseLatex(formula);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'terminal_patch',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      `Отримайте root-ключ вузла — оберіть правильний фрагмент для «${formula.title}»:`,
      formula,
    ),
    lhsLatex: `${premise ? `${premise} ` : ''}\\;\\text{[ ??? ]}`,
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}

function buildSapperWireTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const distractors = pickDistractorLabels(formula, pool, rng, 2, 'latex', true);
  const rawOptions = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    { id: 'wrong-self', label: formula.wrongLatex, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);

  const options = rawOptions.map((opt, i) => ({
    ...opt,
    wireColor: WIRE_COLORS[i % WIRE_COLORS.length],
  }));

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'sapper_wire',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      `Розблокуйте кришку модуля бомби — оберіть правильну формулу «${formula.title}»:`,
      formula,
    ),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: `${formula.errorHint} ${formula.intuition}`,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}

function buildKahootQuizTask(
  world: 'treasure' | 'tower',
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const distractors = pickDistractorLabels(formula, pool, rng, 2, 'latex', true);
  const options = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    { id: 'wrong-self', label: formula.wrongLatex, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: world === 'treasure' ? 'treasure_quiz' : 'tower_quiz',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    questionText: promptFor(
      world === 'treasure'
        ? `Відкрийте скарбницю! Оберіть точну формулу «${formula.title}», щоб запустити потік скарбів:`
        : `Отримайте будівельні блоки! Оберіть точну формулу «${formula.title}», щоб підняти Вежу:`,
      formula,
    ),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 18,
  };
}

function buildBureauEvidenceTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const distractors = pickDistractorLabels(formula, pool, rng, 3, 'latex', true);
  const options = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    ...distractors.map((label, i) => ({ id: `d-${i}`, label, isLatex: true })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'bureau_evidence',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: `Справа: ${formula.title}`,
    questionText: promptFor(formula.detectiveClue, formula),
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: formula.intuition,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 20,
  };
}

function buildAlchemistValveTask(
  formula: FormulaItem,
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  const prop = formula.proportionality;
  if (!prop) throw new Error(`Formula ${formula.id} has no proportionality rule`);
  const options = rng.shuffle([
    { id: 'correct', label: prop.correctOutcome, isLatex: false },
    ...prop.distractors.map((d, i) => ({ id: `d-${i}`, label: d, isLatex: false })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'alchemist_valve',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: Math.min(2.5, Number((formula.difficulty + 0.25).toFixed(2))),
    isBoss,
    title: `Контроль тиску: ${formula.title}`,
    questionText: `Якщо параметр ${prop.changeLabel}, що станеться з результатом у формулі?`,
    formulaLatex: formula.latex,
    valveVariable: prop.variableLatex,
    valveChange: prop.changeLabel,
    conditionLatex: resolveRelation(formula).conditions,
    options,
    correctOptionId: 'correct',
    explanation: prop.explanation,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 20,
  };
}

/**
 * Builds one formula-backed task. Choice modes use answer-family and text-key eligibility;
 * these safeguards do not prove every candidate is scientifically exclusive.
 */
export function buildFormulaTask(
  mode: FormulaMode,
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isBoss = false,
): GameTask {
  switch (mode) {
    case 'assemble':
      return buildAssembleTask(formula, pool, rng, idx, false, isBoss);
    case 'crucible':
      return buildAssembleTask(formula, pool, rng, idx, true, isBoss);
    case 'find_error':
      return buildFindErrorTask(formula, pool, rng, idx);
    case 'terminal_patch':
      return buildTerminalPatchTask(formula, pool, rng, idx, isBoss);
    case 'sapper_wire':
      return buildSapperWireTask(formula, pool, rng, idx, isBoss);
    case 'treasure_quiz':
      return buildKahootQuizTask('treasure', formula, pool, rng, idx, isBoss);
    case 'tower_quiz':
      return buildKahootQuizTask('tower', formula, pool, rng, idx, isBoss);
    case 'bureau_evidence':
      return buildBureauEvidenceTask(formula, pool, rng, idx, isBoss);
    case 'alchemist_valve':
      return buildAlchemistValveTask(formula, rng, idx, isBoss);
  }
}

function buildMentalTask(
  world: WorldMode,
  rng: Rng,
  idx: number,
  preferredSubject?: 'math' | 'physics',
  isBoss = false,
): GameTask {
  if (world === 'bureau') {
    const ic = generateInterrogationCase(rng, preferredSubject);
    return {
      id: `task-${idx}-interrog`,
      kind: 'bureau_interrogation',
      topicId: ic.topicId,
      subject: ic.subject,
      difficulty: ic.difficulty,
      isBoss,
      title: `Допит: ${ic.title}`,
      questionText: 'Перевірте числа у свідченнях і натисніть «Брехня!» або «Правда»:',
      suspectStatement: ic.statement,
      suspectFormulaLatex: ic.formulaLatex,
      isLie: ic.isLie,
      explanation: ic.explanation,
      answerDisplayLatex: ic.formulaLatex,
      timeLimitSec: isBoss ? 11 : 16,
    };
  }

  const mm = generateMentalMath(rng, preferredSubject);
  return {
    id: `task-${idx}-mental`,
    kind: world === 'sapper' ? 'sapper_keypad' : 'terminal_ddos',
    topicId: mm.topicId,
    subject: mm.subject,
    difficulty: mm.difficulty,
    isBoss,
    title: world === 'sapper' ? `Кодовий замок · ${mm.title}` : `Усний розрахунок · ${mm.title}`,
    questionText: mm.prompt,
    numericPrompt: mm.prompt,
    numericPromptLatex: mm.latex,
    expectedNumeric: mm.answer,
    explanation: mm.explanation,
    answerDisplayLatex: mm.latex.replace('?', mm.answer),
    timeLimitSec: isBoss ? 11 : 18,
  };
}

export function generateSessionTasks(params: {
  world: WorldMode;
  sessionType: SessionType;
  topicIds: string[];
  srs: SrsMap;
  seed: number;
  count?: number;
}): GameTask[] {
  const { world, sessionType, topicIds, srs, seed } = params;
  const rng = createRng(seed);
  const pool = getFormulasByTopics(topicIds);
  const effectivePool = pool.length > 0 ? pool : ALL_FORMULAS;

  const hasMath = effectivePool.some((f) => f.subject === 'math');
  const hasPhysics = effectivePool.some((f) => f.subject === 'physics');
  const preferredSubject =
    hasMath && !hasPhysics ? 'math' : !hasMath && hasPhysics ? 'physics' : undefined;

  const totalCount =
    params.count ??
    (sessionType === 'timed'
      ? 10
      : sessionType === 'training'
        ? Math.min(20, effectivePool.length)
        : sessionType === 'team'
          ? 10
          : 40);

  const orderedFormulas: FormulaItem[] =
    sessionType === 'training'
      ? [...effectivePool].sort((a, b) => {
          const pa = getFormulaPriority(srs[a.id]);
          const pb = getFormulaPriority(srs[b.id]);
          if (Math.abs(pb - pa) > 5) return pb - pa;
          return rng.next() - 0.5;
        })
      : rng.shuffle(effectivePool);

  const propPool = effectivePool.filter((f) => Boolean(f.proportionality));
  const fallbackPropPool = ALL_FORMULAS.filter((f) => Boolean(f.proportionality));

  const tasks: GameTask[] = [];

  for (let i = 0; i < totalCount; i++) {
    const formula = orderedFormulas[i % orderedFormulas.length];
    const isBoss = sessionType === 'timed' && i >= totalCount - 3;

    if (sessionType === 'training') {
      const mod = i % 3;
      if (mod === 0) {
        const mode: FormulaMode = world === 'alchemist' ? 'crucible' : 'assemble';
        tasks.push(buildFormulaTask(mode, formula, effectivePool, rng, i));
      } else if (mod === 1) {
        tasks.push(buildFormulaTask('find_error', formula, effectivePool, rng, i));
      } else if (world === 'bureau') {
        tasks.push(buildFormulaTask('bureau_evidence', formula, effectivePool, rng, i));
      } else if (world === 'sapper') {
        tasks.push(buildFormulaTask('sapper_wire', formula, effectivePool, rng, i));
      } else if (world === 'treasure') {
        tasks.push(buildFormulaTask('treasure_quiz', formula, effectivePool, rng, i));
      } else if (world === 'tower') {
        tasks.push(buildFormulaTask('tower_quiz', formula, effectivePool, rng, i));
      } else if (world === 'alchemist' && formula.proportionality) {
        tasks.push(buildFormulaTask('alchemist_valve', formula, effectivePool, rng, i));
      } else {
        tasks.push(buildFormulaTask('terminal_patch', formula, effectivePool, rng, i));
      }
      continue;
    }

    const useSecondary = i % 3 === 2;

    if (world === 'terminal') {
      if (useSecondary) {
        tasks.push(buildMentalTask('terminal', rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildFormulaTask('terminal_patch', formula, effectivePool, rng, i, isBoss));
      }
    } else if (world === 'sapper') {
      if (useSecondary) {
        tasks.push(buildMentalTask('sapper', rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildFormulaTask('sapper_wire', formula, effectivePool, rng, i, isBoss));
      }
    } else if (world === 'treasure' || world === 'tower') {
      if (useSecondary) {
        tasks.push(buildMentalTask(world, rng, i, preferredSubject, isBoss));
      } else {
        const mode: FormulaMode = world === 'treasure' ? 'treasure_quiz' : 'tower_quiz';
        tasks.push(buildFormulaTask(mode, formula, effectivePool, rng, i, isBoss));
      }
    } else if (world === 'bureau') {
      if (useSecondary) {
        tasks.push(buildMentalTask('bureau', rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildFormulaTask('bureau_evidence', formula, effectivePool, rng, i, isBoss));
      }
    } else {
      if (useSecondary) {
        const propFormula =
          propPool.length > 0
            ? propPool[i % propPool.length]
            : fallbackPropPool[i % fallbackPropPool.length];
        tasks.push(buildFormulaTask('alchemist_valve', propFormula, effectivePool, rng, i, isBoss));
      } else {
        tasks.push(buildFormulaTask('crucible', formula, effectivePool, rng, i, isBoss));
      }
    }
  }

  return tasks;
}
