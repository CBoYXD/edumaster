export type Subject = 'math' | 'physics';

export const WORLD_MODES = [
  'sapper',
  'terminal',
  'treasure',
  'tower',
  'bureau',
  'alchemist',
] as const;

export type WorldMode = (typeof WORLD_MODES)[number];

export function isWorldMode(value: unknown): value is WorldMode {
  return typeof value === 'string' && (WORLD_MODES as readonly string[]).includes(value);
}

export type SessionType = 'training' | 'timed' | 'survival' | 'team';

export type TeamId = 'alpha' | 'omega' | 'sigma' | 'delta';

export interface VariableDef {
  symbol: string;
  name: string;
  unit: string;
}

export interface ProportionalityRule {
  variableLatex: string;
  changeLabel: string;
  correctOutcome: string;
  distractors: string[];
  explanation: string;
}

export interface FormulaSeed {
  id: string;
  subject: Subject;
  topicId: string;
  title: string;
  grade: number; // 7..11
  difficulty: number; // 1.0..2.5
  latex: string;
  lhs: string;
  rhsTokens: string[];
  distractorTokens?: string[];
  wrongLatex: string;
  errorHint: string;
  expressTarget?: {
    targetLatex: string;
    answerLatex: string;
    distractors: string[];
  };
  detectiveClue: string;
  alchemistIngredients: string[];
  proportionality?: ProportionalityRule;
  variables: VariableDef[];
  intuition: string;
}

export interface FormulaItem extends FormulaSeed {
  branch: string;
  topicTitle: string;
}

export interface TopicSection {
  id: string;
  subject: Subject;
  branch: string;
  title: string;
  grades: string;
  description: string;
}

export interface SrsRecord {
  formulaId: string;
  ease: number;
  intervalDays: number;
  repetitions: number;
  correctCount: number;
  wrongCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  mastery: number; // 0..100
}

export type SrsMap = Record<string, SrsRecord>;

export type TaskKind =
  | 'assemble'
  | 'find_error'
  | 'express_var'
  | 'flashcard'
  | 'terminal_patch'
  | 'terminal_ddos'
  | 'sapper_wire'
  | 'sapper_keypad'
  | 'bureau_evidence'
  | 'bureau_interrogation'
  | 'alchemist_crucible'
  | 'alchemist_valve'
  | 'treasure_quiz'
  | 'tower_quiz';

export interface GameTask {
  id: string;
  kind: TaskKind;
  formulaId?: string;
  topicId: string;
  subject: Subject;
  difficulty: number;
  title: string;
  prompt: string;
  isBoss?: boolean;
  formulaLatex?: string;
  lhsLatex?: string;
  options?: { id: string; label: string; isLatex?: boolean; wireColor?: string }[];
  correctOptionId?: string;
  tokens?: string[];
  correctSequence?: string[];
  orderMatters?: boolean;
  numericPrompt?: string;
  numericPromptLatex?: string;
  expectedNumeric?: string;
  suspectStatement?: string;
  suspectFormulaLatex?: string;
  isLie?: boolean;
  valveVariable?: string;
  valveChange?: string;
  explanation: string;
  answerDisplayLatex?: string;
  variables?: VariableDef[];
  timeLimitSec: number;
}

export interface TaskAnswerEvent {
  taskId: string;
  formulaId?: string;
  difficulty: number;
  responseTimeMs: number;
  timeLimitMs: number;
  correct: boolean;
  isBoss?: boolean;
  actionBonus?: number;
}

export interface ScoreBreakdown {
  basePoints: number;
  kDiff: number;
  kTime: number;
  kCombo: number;
  pointsAwarded: number;
  flaggedFast: boolean;
}

export interface EloRankInfo {
  name: string;
  minElo: number;
  maxElo: number | null;
  accent: string;
}

export interface PlayerProfile {
  id: string;
  uid?: string | null;
  callsign: string;
  isAuthenticated: boolean;
  username?: string;
  // Unified Offline stats (1st global rating across all modes)
  offlineTotalScore: number;
  offlineBestScore: number;
  offlineGamesPlayed: number;
  offlineTotalCorrect: number;
  offlineTotalAnswered: number;
  offlineBestStreak: number;
  // Unified Online stats (2nd global rating across all modes)
  onlineRatingPoints: number;
  onlineTotalScore: number;
  onlineWins: number;
  onlineMatchesPlayed: number;
  createdAt: number;
}

export interface OfflineStats {
  totalScore: number;
  bestScore: number;
  gamesPlayed: number;
  totalCorrect: number;
  totalAnswered: number;
  bestStreak: number;
}

export interface OnlineStats {
  ratingPoints: number;
  totalOnlineScore: number;
  wins: number;
  matchesPlayed: number;
}

/** The signed-in account as returned by the API. */
export interface PlayerAccount {
  uid: string;
  username: string;
  callsign: string;
  preferredWorld: WorldMode;
  offline: OfflineStats;
  online: OnlineStats;
}

export interface OfflineLeaderboardEntry {
  uid: string;
  callsign: string;
  totalScore: number;
  bestScore: number;
  gamesPlayed: number;
  totalCorrect: number;
  totalAnswered: number;
  bestStreak: number;
  isCurrentUser?: boolean;
}

export interface OnlineLeaderboardEntry {
  uid: string;
  callsign: string;
  ratingPoints: number;
  totalOnlineScore: number;
  wins: number;
  matchesPlayed: number;
  isCurrentUser?: boolean;
}

export interface OfflineSyncItem {
  id: string;
  timestamp: number;
  score: number;
  correctCount: number;
  totalCount: number;
  bestStreak: number;
  world: WorldMode;
  sessionType: SessionType;
  synced: boolean;
}

export interface TeamDefinition {
  id: TeamId;
  name: string;
  colorHex: string;
  bgClass: string;
  score: number;
  modeProgress: number; // Floors stacked, gold collected, modules defused, layers breached
}

export interface TeamPlayerState {
  id: string;
  uid: string | null;
  callsign: string;
  teamId: TeamId;
  score: number;
  solved: number;
  correct: number;
  streak: number;
  modeActionsCompleted: number;
  connected: boolean;
  finished: boolean;
}

export interface TeamFeedEvent {
  id: string;
  timestamp: number;
  teamId: TeamId;
  callsign: string;
  text: string;
  points: number;
}

export interface TeamRoomState {
  roomCode: string;
  hostId: string;
  hostUid: string | null;
  world: WorldMode;
  topicIds: string[];
  questionCount: number;
  seed: number;
  status: 'waiting' | 'playing' | 'finished';
  teams: TeamDefinition[];
  players: TeamPlayerState[];
  feed: TeamFeedEvent[];
  startedAt: number | null;
  finishedAt: number | null;
  winnerTeamId: TeamId | null;
  rankedEligible: boolean; // True when >= 2 real players participated
}

export interface OpenRoomSummary {
  roomCode: string;
  hostCallsign: string;
  world: WorldMode;
  playerCount: number;
  teamCount: number;
  questionCount: number;
}
