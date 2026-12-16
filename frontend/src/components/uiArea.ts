import type { SessionType } from '../types/curriculum';
import type { ActiveTab } from './TopNav';

/** `notebook`: formulas and training. `match`: the mode lobby, live play and its ratings. */
export type UiArea = 'notebook' | 'match';

export type RatingBoard = 'offline' | 'online';

/** Which visual treatment the shell, the screen and its dialogs wear. A running session wins. */
export function getUiArea(
  sessionType: SessionType | undefined,
  tab: ActiveTab,
  ratingBoard: RatingBoard,
): UiArea {
  if (sessionType) return sessionType === 'team' ? 'match' : 'notebook';
  if (tab === 'worlds' || tab === 'team') return 'match';
  if (tab === 'leaderboard' && ratingBoard === 'online') return 'match';
  return 'notebook';
}
