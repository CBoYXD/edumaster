export function awardAction<T extends { bonusPoints: number }>(result: T, usedHint: boolean): T {
  return { ...result, bonusPoints: Math.max(0, result.bonusPoints - (usedHint ? 1 : 0)) };
}
