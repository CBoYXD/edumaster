import { duelSolids } from '../modes/three/geometryLab';
import { useCallback, useState } from 'react';
import {
  createBombHardware,
  generateSapperChallenge,
  generateTerminalPuzzle,
} from '../../engine/modeActions';
import { useLatest } from '../../hooks/useLatest';
import type { WorldMode } from '../../types/curriculum';
import { mountSapperBombScene } from '../modes/three/SapperBombScene';
import { mountTerminalLaptopScene } from '../modes/three/TerminalLaptopScene';
import { mountTreasureVaultScene } from '../modes/three/TreasureVaultScene';
import { ThreeStage, type ThreeStageContext } from '../modes/three/ThreeStage';
import type { DuelPad } from '../modes/three/duelPad';

const instructions = {
  classic: 'Оберіть фігуру за номером відповіді',
  sapper: 'Оберіть перемикач за номером відповіді',
  terminal: 'Натисніть на рядок на екрані ноутбука',
  treasure: 'Оберіть кристал за номером відповіді',
};

interface Props {
  mode: WorldMode;
  seed: number;
  pad: DuelPad;
}

export function DuelScene({ mode, seed, pad }: Props) {
  const latest = useLatest(pad);
  const [unavailable, setUnavailable] = useState(false);
  const fallback = useCallback(() => setUnavailable(true), []);
  if (unavailable) return null;
  const ready = (ctx: ThreeStageContext) => {
    const duel = () => latest.current;
    switch (mode) {
      case 'classic':
        duelSolids(ctx, duel);
        break;
      case 'terminal':
        mountTerminalLaptopScene(ctx, generateTerminalPuzzle(0, seed), { duel });
        break;
      case 'sapper': {
        const hardware = createBombHardware(seed, 8);
        mountSapperBombScene(ctx, hardware, generateSapperChallenge(hardware, 1, seed), {
          onCutWire: () => {},
          onToggleSwitch: (i) => duel().pick(i),
          duel,
        });
        break;
      }
      case 'treasure':
        mountTreasureVaultScene(
          ctx,
          { seed, roundIndex: 0, difficulty: 'medium' },
          { onHitItem: () => {}, onTick: () => {}, duel },
        );
        break;
    }
  };
  return (
    <div className="duel-scene">
      <ThreeStage
        heightClass="duel-viewport"
        ariaLabel={instructions[mode]}
        onReady={ready}
        onUnavailable={fallback}
      />
      <p className="sr-only">{instructions[mode]} · 1–4</p>
    </div>
  );
}
