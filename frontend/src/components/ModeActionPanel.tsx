import React from 'react';
import type { BombHardwareState, TerminalNetworkState } from '../engine/modeActions';
import type { ModeDifficulty, WorldMode } from '../types/curriculum';
import { BureauForensicAction } from './modes/BureauForensicAction';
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
  onComplete: (result: ModeActionResult) => void;
}

export const ModeActionPanel: React.FC<ModeActionPanelProps> = ({
  paused,
  world,
  difficulty = 'medium',
  roundIndex,
  seed,
  bombState,
  terminalState,
  onComplete,
}) => {
  if (world === 'classic') return null;
  if (world === 'sapper') {
    return (
      <SapperDefusalAction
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
  return <BureauForensicAction roundIndex={roundIndex} seed={seed} onComplete={onComplete} />;
};
