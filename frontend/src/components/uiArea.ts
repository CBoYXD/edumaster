import type { SessionType } from '../types/curriculum';
import type { ActiveTab } from './TopNav';

/** Unified Pro Arena treatment used across every tab and session. */
export type UiArea = 'arena';

/** Returns the single unified visual treatment for the entire application. */
export function getUiArea(
  _sessionType?: SessionType,
  _tab?: ActiveTab,
): UiArea {
  return 'arena';
}
