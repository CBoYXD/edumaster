import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { BombHardwareState, TerminalNetworkState, TowerFloor } from '../../engine/modeActions';
import type { ModeDifficulty, WorldMode } from '../../types/curriculum';
import { ModeActionPanel, type ModeActionResult } from '../ModeActionPanel';

interface ModeActionStepProps {
  paused: boolean;
  world: WorldMode;
  worldName: string;
  difficulty?: ModeDifficulty;
  index: number;
  seed: number;
  bombState: BombHardwareState;
  terminalState: TerminalNetworkState;
  towerFloors: TowerFloor[];
  onComplete: (result: ModeActionResult) => void;
}

/** Step 2: the interactive mode action unlocked by a correct answer. */
export const ModeActionStep: React.FC<ModeActionStepProps> = ({
  paused,
  world,
  worldName,
  difficulty = 'medium',
  index,
  seed,
  bombState,
  terminalState,
  towerFloors,
  onComplete,
}) => (
  <div>
    <div className="mt-4 flex items-start gap-2 text-sm font-extrabold text-good">
      <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>
        Формулу підтверджено — виконуйте дію режиму «{worldName}»:
      </span>
    </div>

    <ModeActionPanel
      paused={paused}
      key={`action-${world}-${index}`}
      world={world}
      difficulty={difficulty}
      roundIndex={index}
      seed={seed}
      bombState={bombState}
      terminalState={terminalState}
      towerFloors={towerFloors}
      onComplete={onComplete}
    />
  </div>
);
