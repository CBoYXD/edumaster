import type { FormulaItem, SrsMap, SrsRecord } from '../types/curriculum';

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialSrsRecord(formulaId: string, now = Date.now()): SrsRecord {
  return {
    formulaId,
    ease: 2.5,
    intervalDays: 0,
    repetitions: 0,
    correctCount: 0,
    wrongCount: 0,
    lastReviewedAt: 0,
    nextReviewAt: now,
    mastery: 0,
  };
}

/**
 * Updates SM-2 spaced repetition state for a formula.
 * quality: 0 (fail) .. 5 (instant fluent answer)
 */
export function updateSrsRecord(
  existing: SrsRecord | undefined,
  formulaId: string,
  correct: boolean,
  responseTimeMs: number,
  now = Date.now(),
): SrsRecord {
  const prev = existing ?? createInitialSrsRecord(formulaId, now);

  let quality: number;
  if (!correct) {
    quality = 1;
  } else if (responseTimeMs < 4000) {
    quality = 5;
  } else if (responseTimeMs < 9000) {
    quality = 4;
  } else {
    quality = 3;
  }

  let repetitions = prev.repetitions;
  let intervalDays = prev.intervalDays;
  let ease = prev.ease;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 0.25; // repeat again soon (6h)
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 4;
    } else {
      intervalDays = Math.round(intervalDays * ease);
    }
    repetitions += 1;
  }

  ease = Math.max(
    1.3,
    Number((ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2)),
  );

  const correctCount = prev.correctCount + (correct ? 1 : 0);
  const wrongCount = prev.wrongCount + (correct ? 0 : 1);

  const accuracyRatio = correctCount / Math.max(1, correctCount + wrongCount);
  const repBoost = Math.min(1, repetitions / 4);
  const mastery = Math.max(
    0,
    Math.min(100, Math.round((accuracyRatio * 0.55 + repBoost * 0.45) * 100)),
  );

  return {
    formulaId,
    ease,
    intervalDays,
    repetitions,
    correctCount,
    wrongCount,
    lastReviewedAt: now,
    nextReviewAt: now + Math.round(intervalDays * DAY_MS),
    mastery,
  };
}

/**
 * Computes SRS priority score: higher means the player should practice this formula sooner.
 */
export function getFormulaPriority(record: SrsRecord | undefined, now = Date.now()): number {
  if (!record || record.lastReviewedAt === 0) return 60; // unseen
  let score = 0;
  if (record.nextReviewAt <= now) {
    const overdueDays = Math.min(14, (now - record.nextReviewAt) / DAY_MS);
    score += 80 + overdueDays * 4;
  }
  score += Math.max(0, 100 - record.mastery) * 0.5;
  score += Math.min(40, record.wrongCount * 10);
  return score;
}

export function getTopicMastery(topicId: string, formulas: FormulaItem[], srs: SrsMap): number {
  const topicFormulas = formulas.filter((f) => f.topicId === topicId);
  if (topicFormulas.length === 0) return 0;
  let sum = 0;
  for (const f of topicFormulas) {
    sum += srs[f.id]?.mastery ?? 0;
  }
  return Math.round(sum / topicFormulas.length);
}

export function getOverallMastery(
  formulas: FormulaItem[],
  srs: SrsMap,
): {
  percent: number;
  studiedCount: number;
  masteredCount: number;
  dueCount: number;
} {
  if (formulas.length === 0) {
    return { percent: 0, studiedCount: 0, masteredCount: 0, dueCount: 0 };
  }
  const now = Date.now();
  let sum = 0;
  let studiedCount = 0;
  let masteredCount = 0;
  let dueCount = 0;

  for (const f of formulas) {
    const rec = srs[f.id];
    if (rec && rec.lastReviewedAt > 0) {
      studiedCount += 1;
      sum += rec.mastery;
      if (rec.mastery >= 80) masteredCount += 1;
      if (rec.nextReviewAt <= now) dueCount += 1;
    }
  }

  return {
    percent: Math.round(sum / formulas.length),
    studiedCount,
    masteredCount,
    dueCount,
  };
}
