import { useArena } from './modes/PlayArena';
import { ClassicGeometry } from './modes/ClassicGeometry';
import React from 'react';
import type { BombHardwareState, TerminalNetworkState } from '../engine/modeActions';
import type { ModeDifficulty, WorldMode } from '../types/curriculum';
import { SapperDefusalAction } from './modes/SapperDefusalAction';
import { TerminalHackAction } from './modes/TerminalHackAction';
import { TreasureCatchAction } from './modes/TreasureCatchAction';
import type { ModeActionResult } from './modes/types';

export type { ModeActionResult } from './modes/types';

interface ModeActionPanelProps {
  paused: boolean;
  world: WorldMode;
  difficulty?: ModeDifficulty;
  roundIndex: number;
  seed: number;
  bombState: BombHardwareState;
  terminalState: TerminalNetworkState;
  onComplete?: (result: ModeActionResult) => void;
}

export const ModeActionPanel: React.FC<ModeActionPanelProps> = ({
  paused,
  world,
  difficulty = 'medium',
  roundIndex,
  seed,
  bombState,
  terminalState,
  onComplete: callback,
}) => {
  const arena = useArena();
  const onComplete = arena?.complete ?? callback;
  if (!onComplete) throw new Error('A mode must report its result to an arena or callback.');
  if (world === 'classic')
    return (
      <ClassicGeometry
        seed={seed}
        roundIndex={roundIndex}
        paused={paused}
        onComplete={onComplete}
      />
    );
  if (world === 'sapper') {
    return (
      <SapperDefusalAction
        paused={paused}
        bombState={bombState}
        roundIndex={roundIndex}
        seed={seed}
        onComplete={onComplete}
      />
    );
  }
  if (world === 'terminal') {
    return (
      <TerminalHackAction
        paused={paused}
        terminalState={terminalState}
        roundIndex={roundIndex}
        seed={seed}
        onComplete={onComplete}
      />
    );
  }
  if (world === 'treasure') {
    return (
      <TreasureCatchAction
        paused={paused}
        difficulty={difficulty}
        roundIndex={roundIndex}
        seed={seed}
        onComplete={onComplete}
      />
    );
  }
  return null;
};
