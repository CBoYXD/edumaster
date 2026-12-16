import React from 'react';
import type { BombHardwareState, TerminalNetworkState, TowerFloor } from '../engine/modeActions';
import type { ModeDifficulty, WorldMode } from '../types/curriculum';
import { AlchemistReactorAction } from './modes/AlchemistReactorAction';
import { BureauForensicAction } from './modes/BureauForensicAction';
import { SapperDefusalAction } from './modes/SapperDefusalAction';
import { TerminalHackAction } from './modes/TerminalHackAction';
import { TowerStackAction } from './modes/TowerStackAction';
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
  towerFloors: TowerFloor[];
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
  towerFloors,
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
  if (world === 'tower') {
    return (
      <TowerStackAction
        paused={paused}
        difficulty={difficulty}
        towerFloors={towerFloors}
        roundIndex={roundIndex}
        onComplete={onComplete}
      />
    );
  }
  if (world === 'bureau') {
    return <BureauForensicAction roundIndex={roundIndex} seed={seed} onComplete={onComplete} />;
  }
  return (
    <AlchemistReactorAction
      paused={paused}
      difficulty={difficulty}
      roundIndex={roundIndex}
      seed={seed}
      onComplete={onComplete}
    />
  );
};
