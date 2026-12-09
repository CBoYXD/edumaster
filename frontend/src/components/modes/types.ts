import type { TowerFloor } from '../../engine/modeActions';

export interface ModeActionResult {
  success: boolean;
  bonusPoints: number;
  summaryText: string;
  progressDelta: number; // e.g., +1 module defused / +1 floor / +gold / +1 layer
  sapperStrike?: boolean;
  sapperTimeDeltaSec?: number;
  terminalLogLine?: string;
  terminalIntegrityDrop?: number;
  newTowerFloor?: TowerFloor | null;
}
