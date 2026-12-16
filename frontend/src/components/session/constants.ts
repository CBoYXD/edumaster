import type { SessionType } from '../../types/curriculum';

export const STARTING_LIVES = 3;
export const DEFAULT_TASK_TIME_LIMIT_SEC = 18;
export const MAX_BOMB_MODULES = 8;

export const QUESTION_TICK_MS = 100;
export const BOMB_TICK_MS = 1000;
export const BOSS_BANNER_MS = 2400;
export const SHAKE_DURATION_MS = 380;
// Floor for the recorded response time so it is never zero.
export const MIN_RECORDED_RESPONSE_MS = 50;

// Sapper keypad: a wrong code costs time instead of ending the task while enough time remains.
export const KEYPAD_PENALTY_MS = 5000;
export const KEYPAD_PENALTY_MIN_REMAINING_MS = 5500;
export const KEYPAD_PENALTY_FLOOR_MS = 500;

export const TERMINAL_FULL_INTEGRITY = 100;
export const TERMINAL_LAYER_INTEGRITY_STEP = 25;

// Time bar turns red / amber below these percentages of the remaining time.
export const TIME_BAR_DANGER_PCT = 28;
export const TIME_BAR_WARNING_PCT = 55;

export const OPTION_HOTKEYS = ['1', '2', '3', '4'];
export const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', '.'];
export const LIFE_SLOTS = Array.from({ length: STARTING_LIVES }, (_, i) => i);

export const TIMEOUT_MESSAGE = 'Час вичерпано!';

export const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  practice: 'Генератор задач',
  team: 'Командна гра',
  timed: 'Забіг на час',
  survival: 'Виживання',
  training: 'Тренування SRS',
};
