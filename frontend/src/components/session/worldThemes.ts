import type { WorldMode } from '../../types/curriculum';

export interface WorldTheme {
  pageBg: string;
  cardBg: string;
  textMuted: string;
  accentBg: string;
  accentText: string;
  optionIdle: string;
  badgeBg: string;
}

// Colours come from the area (notebook for training, match for team play), not from the world.
const AREA_THEME: WorldTheme = {
  pageBg: 'ui-sheet',
  cardBg: 'ui-panel',
  textMuted: 'text-ink-2',
  accentBg: 'ui-btn ui-btn-primary',
  accentText: 'text-accent',
  optionIdle: 'ui-choice',
  badgeBg: 'ui-tag',
};

export const WORLD_THEMES: Record<WorldMode, WorldTheme> = {
  classic: AREA_THEME,
  sapper: AREA_THEME,
  terminal: AREA_THEME,
  treasure: AREA_THEME,
  tower: AREA_THEME,
  bureau: AREA_THEME,
  alchemist: AREA_THEME,
};
