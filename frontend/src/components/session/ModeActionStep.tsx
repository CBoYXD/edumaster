import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { BombHardwareState, TerminalNetworkState, TowerFloor } from '../../engine/modeActions';
import type { WorldMode } from '../../types/curriculum';
import { ModeActionPanel, type ModeActionResult } from '../ModeActionPanel';

interface ModeActionStepProps {
  paused: boolean;
  world: WorldMode;
  worldName: string;
  index: number;
  seed: number;
  /** Points awarded for the formula answer that unlocked this step. */
  formulaPoints: number;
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
  index,
  seed,
  formulaPoints,
  bombState,
  terminalState,
  towerFloors,
  onComplete,
}) => (
  <div>
    <div className="mt-4 flex items-start gap-2 text-sm font-extrabold text-good">
      <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>
        {formulaPoints > 0
          ? `Формулу розв’язано правильно (+${formulaPoints} очок)! Тепер виконайте дію режиму «${worldName}»:`
          : `Формулу розв’язано правильно (занадто швидко — античіт < 0.8 с)! Виконайте дію режиму «${worldName}» для бонусу:`}
      </span>
    </div>

    <ModeActionPanel
      paused={paused}
      key={`action-${world}-${index}`}
      world={world}
      roundIndex={index}
      seed={seed}
      bombState={bombState}
      terminalState={terminalState}
      towerFloors={towerFloors}
      onComplete={onComplete}
    />
  </div>
);
