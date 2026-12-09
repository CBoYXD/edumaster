import type { EloRankInfo, ScoreBreakdown, TaskAnswerEvent } from '../types/curriculum';

export const MIN_HUMAN_RESPONSE_MS = 800;
export const STARTING_ONLINE_RATING = 1000;
export const CALIBRATION_MATCHES = 10;

export const RATING_TIERS: EloRankInfo[] = [
  { name: 'Бронза', minElo: 0, maxElo: 899, accent: '#B45309' },
  { name: 'Срібло', minElo: 900, maxElo: 1199, accent: '#64748B' },
  { name: 'Золото', minElo: 1200, maxElo: 1499, accent: '#CA8A04' },
  { name: 'Платина', minElo: 1500, maxElo: 1799, accent: '#0284C7' },
  { name: 'Діамант', minElo: 1800, maxElo: 2099, accent: '#2563EB' },
  { name: 'Гросмейстер', minElo: 2100, maxElo: null, accent: '#DC2626' },
];

export function getComboMultiplier(streak: number): number {
  if (streak >= 10) return 2.0;
  if (streak >= 5) return 1.5;
  if (streak >= 3) return 1.2;
  return 1.0;
}

export function getTimeMultiplier(responseTimeMs: number, timeLimitMs: number): number {
  if (timeLimitMs <= 0) return 1.0;
  const clamped = Math.max(0, Math.min(responseTimeMs, timeLimitMs));
  const raw = 1 + (timeLimitMs - clamped) / timeLimitMs;
  return Number(Math.max(1.0, Math.min(2.0, raw)).toFixed(3));
}

export function clampDifficulty(diff: number): number {
  return Number(Math.max(1.0, Math.min(2.5, diff)).toFixed(2));
}

export function calculateTaskScore(
  event: TaskAnswerEvent,
  currentStreakAfterAnswer: number,
): ScoreBreakdown {
  if (!event.correct) {
    return {
      basePoints: 0,
      kDiff: clampDifficulty(event.difficulty),
      kTime: 1.0,
      kCombo: 1.0,
      pointsAwarded: 0,
      flaggedFast: false,
    };
  }

  const flaggedFast = event.responseTimeMs < MIN_HUMAN_RESPONSE_MS;
  const kDiff = clampDifficulty(event.difficulty);
  const kTime = flaggedFast ? 1.0 : getTimeMultiplier(event.responseTimeMs, event.timeLimitMs);
  const kCombo = getComboMultiplier(currentStreakAfterAnswer);
  const bossBonus = event.isBoss ? 1.25 : 1.0;

  const pointsAwarded = Math.round(100 * kDiff * kTime * kCombo * bossBonus);

  return {
    basePoints: 100,
    kDiff,
    kTime,
    kCombo,
    pointsAwarded,
    flaggedFast,
  };
}

export function calculateSessionScore(events: TaskAnswerEvent[]): {
  totalScore: number;
  actionBonusTotal: number;
  correctCount: number;
  maxStreak: number;
  flaggedFastCount: number;
  eligibleForSpeedRecord: boolean;
} {
  let totalScore = 0;
  let actionBonusTotal = 0;
  let streak = 0;
  let maxStreak = 0;
  let correctCount = 0;
  let flaggedFastCount = 0;

  for (const ev of events) {
    if (ev.correct) {
      streak += 1;
      correctCount += 1;
      if (streak > maxStreak) maxStreak = streak;
      const breakdown = calculateTaskScore(ev, streak);
      if (breakdown.flaggedFast) {
        flaggedFastCount += 1;
      } else {
        totalScore += breakdown.pointsAwarded;
      }
      const bonus = Math.max(0, Math.round(ev.actionBonus ?? 0));
      actionBonusTotal += bonus;
      totalScore += bonus;
    } else {
      streak = 0;
    }
  }

  const eligibleForSpeedRecord = flaggedFastCount === 0 && events.length > 0;

  return {
    totalScore,
    actionBonusTotal,
    correctCount,
    maxStreak,
    flaggedFastCount,
    eligibleForSpeedRecord,
  };
}

export function calculateOnlineRatingDelta(won: boolean, isDraw: boolean): number {
  if (won) return 35;
  if (isDraw) return 10;
  return -15;
}

export function getRatingTier(points: number): EloRankInfo {
  for (let i = RATING_TIERS.length - 1; i >= 0; i--) {
    if (points >= RATING_TIERS[i].minElo) {
      return RATING_TIERS[i];
    }
  }
  return RATING_TIERS[0];
}

export interface SessionStats {
  correctCount: number;
  answeredCount: number;
  bestStreak: number;
}

export function summarizeAnswerEvents(events: TaskAnswerEvent[]): SessionStats {
  let correctCount = 0;
  let streak = 0;
  let bestStreak = 0;
  for (const event of events) {
    if (event.correct) {
      correctCount += 1;
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
    } else {
      streak = 0;
    }
  }
  return { correctCount, answeredCount: events.length, bestStreak };
}
