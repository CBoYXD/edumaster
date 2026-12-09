import type { FormulaItem, GameTask, SessionType, SrsMap, WorldMode } from '../types/curriculum';
import { ALL_FORMULAS, getFormulasByTopics } from '../data/formulas';
import { createRng, type Rng } from './prng';
import { getFormulaPriority } from './srs';
import { generateInterrogationCase, generateMentalMath } from './mentalMath';

const WIRE_COLORS = ['#EF4444', '#F59E0B', '#38BDF8', '#10B981'];

function pickDistractorFormulas(
  target: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  count: number,
): FormulaItem[] {
  const sameSubject = pool.filter((f) => f.id !== target.id && f.subject === target.subject);
  const sameTopic = sameSubject.filter((f) => f.topicId === target.topicId);
  const fallback = ALL_FORMULAS.filter((f) => f.id !== target.id && f.subject === target.subject);

  const candidates = [
    ...rng.shuffle(sameTopic),
    ...rng.shuffle(sameSubject),
    ...rng.shuffle(fallback),
  ];
  const picked: FormulaItem[] = [];
  const usedLatex = new Set<string>([target.latex, target.rhsTokens.join(' ')]);

  for (const c of candidates) {
    if (picked.length >= count) break;
    const rhsKey = c.rhsTokens.join(' ');
    if (!usedLatex.has(c.latex) && !usedLatex.has(rhsKey)) {
      usedLatex.add(c.latex);
      usedLatex.add(rhsKey);
      picked.push(c);
    }
  }
  return picked;
}

function buildAssembleTask(
  formula: FormulaItem,
  pool: FormulaItem[],
  rng: Rng,
  idx: number,
  isCrucible = false,
  isBoss = false,
): GameTask {
  const seq =
    formula.rhsTokens.length >= 2 ? formula.rhsTokens : [formula.lhs, '=', ...formula.rhsTokens];
  const extrasPool = [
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
  const distractors: string[] = [];
  const seqSet = new Set(seq);

  const neighbors = pickDistractorFormulas(formula, pool, rng, 2);
  for (const n of neighbors) {
    for (const tok of n.rhsTokens) {
      if (!seqSet.has(tok) && !distractors.includes(tok) && distractors.length < 2) {
        distractors.push(tok);
      }
    }
  }
  for (const e of rng.shuffle(extrasPool)) {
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
    prompt: isCrucible
      ? `Додайте компоненти у тигель, щоб синтезувати формулу «${formula.title}»:`
      : `Зберіть праву частину формули «${formula.title}» з блоків:`,
    lhsLatex: formula.rhsTokens.length >= 2 ? `${formula.lhs} =` : undefined,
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
  const distractors = pickDistractorFormulas(formula, pool, rng, 2);
  const options = rng.shuffle([
    { id: 'err', label: formula.wrongLatex, isLatex: true },
    { id: 'ok1', label: formula.latex, isLatex: true },
    ...distractors.slice(0, 2).map((d, i) => ({
      id: `ok-d-${i}`,
      label: d.latex,
      isLatex: true,
    })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'find_error',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: Math.min(2.5, Number((formula.difficulty + 0.15).toFixed(2))),
    title: 'Пошук помилки у формулі',
    prompt: 'Серед чотирьох записів сховалася ОДНА хибна формула. Знайдіть її:',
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
  const distractors = pickDistractorFormulas(formula, pool, rng, 3);
  const correctRhs = formula.rhsTokens.join(' ');
  const options = rng.shuffle([
    { id: 'correct', label: correctRhs, isLatex: true },
    ...distractors.map((d, i) => ({
      id: `d-${i}`,
      label: d.rhsTokens.join(' '),
      isLatex: true,
    })),
  ]);

  return {
    id: `task-${idx}-${formula.id}`,
    kind: 'terminal_patch',
    formulaId: formula.id,
    topicId: formula.topicId,
    subject: formula.subject,
    difficulty: formula.difficulty,
    isBoss,
    title: formula.title,
    prompt: `Отримайте root-ключ вузла — оберіть правильний фрагмент для «${formula.title}»:`,
    lhsLatex: `${formula.lhs} = \\;\\text{[ ??? ]}`,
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
  const distractors = pickDistractorFormulas(formula, pool, rng, 3);
  const rawOptions = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    { id: 'wrong-self', label: formula.wrongLatex, isLatex: true },
    ...distractors.slice(0, 2).map((d, i) => ({
      id: `d-${i}`,
      label: d.latex,
      isLatex: true,
    })),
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
    prompt: `Розблокуйте кришку модуля бомби — оберіть правильну формулу «${formula.title}»:`,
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
  const distractors = pickDistractorFormulas(formula, pool, rng, 3);
  const options = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    { id: 'wrong-self', label: formula.wrongLatex, isLatex: true },
    ...distractors.slice(0, 2).map((d, i) => ({
      id: `d-${i}`,
      label: d.latex,
      isLatex: true,
    })),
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
    prompt:
      world === 'treasure'
        ? `Відкрийте скарбницю! Оберіть точну формулу «${formula.title}», щоб запустити потік скарбів:`
        : `Отримайте будівельні блоки! Оберіть точну формулу «${formula.title}», щоб підняти Вежу:`,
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
  const distractors = pickDistractorFormulas(formula, pool, rng, 3);
  const options = rng.shuffle([
    { id: 'correct', label: formula.latex, isLatex: true },
    ...distractors.map((d, i) => ({
      id: `d-${i}`,
      label: d.latex,
      isLatex: true,
    })),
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
    prompt: formula.detectiveClue,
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
  const prop = formula.proportionality!;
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
    prompt: `Якщо параметр ${prop.changeLabel}, що станеться з результатом у формулі?`,
    formulaLatex: formula.latex,
    valveVariable: prop.variableLatex,
    valveChange: prop.changeLabel,
    options,
    correctOptionId: 'correct',
    explanation: prop.explanation,
    answerDisplayLatex: formula.latex,
    variables: formula.variables,
    timeLimitSec: isBoss ? 11 : 20,
  };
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
      prompt: 'Перевірте числа у свідченнях і натисніть «Брехня!» або «Правда»:',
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
    prompt: mm.prompt,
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
        tasks.push(buildAssembleTask(formula, effectivePool, rng, i, world === 'alchemist'));
      } else if (mod === 1) {
        tasks.push(buildFindErrorTask(formula, effectivePool, rng, i));
      } else if (world === 'bureau') {
        tasks.push(buildBureauEvidenceTask(formula, effectivePool, rng, i));
      } else if (world === 'sapper') {
        tasks.push(buildSapperWireTask(formula, effectivePool, rng, i));
      } else if (world === 'treasure' || world === 'tower') {
        tasks.push(buildKahootQuizTask(world, formula, effectivePool, rng, i));
      } else if (world === 'alchemist' && formula.proportionality) {
        tasks.push(buildAlchemistValveTask(formula, rng, i));
      } else {
        tasks.push(buildTerminalPatchTask(formula, effectivePool, rng, i));
      }
      continue;
    }

    const useSecondary = i % 3 === 2;

    if (world === 'terminal') {
      if (useSecondary) {
        tasks.push(buildMentalTask('terminal', rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildTerminalPatchTask(formula, effectivePool, rng, i, isBoss));
      }
    } else if (world === 'sapper') {
      if (useSecondary) {
        tasks.push(buildMentalTask('sapper', rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildSapperWireTask(formula, effectivePool, rng, i, isBoss));
      }
    } else if (world === 'treasure' || world === 'tower') {
      if (useSecondary) {
        tasks.push(buildMentalTask(world, rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildKahootQuizTask(world, formula, effectivePool, rng, i, isBoss));
      }
    } else if (world === 'bureau') {
      if (useSecondary) {
        tasks.push(buildMentalTask('bureau', rng, i, preferredSubject, isBoss));
      } else {
        tasks.push(buildBureauEvidenceTask(formula, effectivePool, rng, i, isBoss));
      }
    } else {
      if (useSecondary) {
        const propFormula =
          propPool.length > 0
            ? propPool[i % propPool.length]
            : fallbackPropPool[i % fallbackPropPool.length];
        tasks.push(buildAlchemistValveTask(propFormula, rng, i, isBoss));
      } else {
        tasks.push(buildAssembleTask(formula, effectivePool, rng, i, true, isBoss));
      }
    }
  }

  return tasks;
}
