import { useCallback, useEffect, useState } from 'react';
import {
  createBombHardware,
  createInitialTower,
  createTerminalNetwork,
  type BombHardwareState,
  type TerminalNetworkState,
  type TowerFloor,
} from '../../engine/modeActions';
import type { WorldMode } from '../../types/curriculum';
import type { ModeActionResult } from '../ModeActionPanel';
import {
  BOMB_TICK_MS,
  MAX_BOMB_MODULES,
  TERMINAL_FULL_INTEGRITY,
  TERMINAL_LAYER_INTEGRITY_STEP,
} from './constants';

interface UseModeStateParams {
  world: WorldMode;
  seed: number;
  taskCount: number;
  /** Sapper bomb countdown only ticks while true. */
  bombCountdownActive: boolean;
  onBombTimerExpired: () => void;
}

/** World-specific state that persists across tasks within one session. */
export function useModeState({
  world,
  seed,
  taskCount,
  bombCountdownActive,
  onBombTimerExpired,
}: UseModeStateParams) {
  const [bombState, setBombState] = useState<BombHardwareState>(() =>
    createBombHardware(seed, Math.min(MAX_BOMB_MODULES, taskCount)),
  );
  const [terminalState, setTerminalState] = useState<TerminalNetworkState>(() =>
    createTerminalNetwork(),
  );
  const [towerFloors, setTowerFloors] = useState<TowerFloor[]>(() => createInitialTower());
  const [treasureBank, setTreasureBank] = useState(0);
  const [modeActionsDone, setModeActionsDone] = useState(0);
  const [lastActionBanner, setLastActionBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!bombCountdownActive) return;
    const id = setInterval(() => {
      setBombState((prev) => {
        if (prev.bombTimerSec <= 1) {
          onBombTimerExpired();
          return { ...prev, bombTimerSec: 0 };
        }
        return { ...prev, bombTimerSec: prev.bombTimerSec - 1 };
      });
    }, BOMB_TICK_MS);
    return () => clearInterval(id);
  }, [bombCountdownActive, onBombTimerExpired]);

  /** Applies a finished mode action; returns whether the bomb detonated. */
  const applyModeAction = useCallback(
    (result: ModeActionResult): boolean => {
      setLastActionBanner(result.summaryText);
      if (result.progressDelta > 0) {
        setModeActionsDone((c) => c + result.progressDelta);
      }

      let bombDetonated = false;
      const newFloor = result.newTowerFloor;
      if (world === 'sapper') {
        setBombState((prev) => {
          const nextStrikes = prev.strikes + (result.sapperStrike ? 1 : 0);
          const nextTimer = Math.max(0, prev.bombTimerSec + (result.sapperTimeDeltaSec ?? 0));
          if (nextStrikes >= prev.maxStrikes || nextTimer <= 0) {
            bombDetonated = true;
          }
          return {
            ...prev,
            strikes: nextStrikes,
            bombTimerSec: nextTimer,
            modulesDefused: prev.modulesDefused + (result.success ? 1 : 0),
          };
        });
      } else if (world === 'terminal') {
        setTerminalState((prev) => {
          const drop = result.terminalIntegrityDrop ?? 0;
          const nextIntegrity = Math.max(0, prev.firewallIntegrity - drop);
          const breachedCount = Math.min(
            prev.layers.length,
            Math.floor((TERMINAL_FULL_INTEGRITY - nextIntegrity) / TERMINAL_LAYER_INTEGRITY_STEP),
          );
          return {
            layers: prev.layers.map((l, i) => ({ ...l, breached: i < breachedCount })),
            firewallIntegrity: nextIntegrity,
            extractedPackets: prev.extractedPackets + (result.success ? 1 : 0),
            logs: result.terminalLogLine ? [...prev.logs, result.terminalLogLine] : prev.logs,
          };
        });
      } else if (world === 'treasure') {
        setTreasureBank((g) => g + result.bonusPoints);
      } else if (world === 'tower' && newFloor) {
        setTowerFloors((prev) => [...prev, newFloor]);
      }
      return bombDetonated;
    },
    [world],
  );

  return {
    bombState,
    terminalState,
    towerFloors,
    treasureBank,
    modeActionsDone,
    lastActionBanner,
    applyModeAction,
  };
}
