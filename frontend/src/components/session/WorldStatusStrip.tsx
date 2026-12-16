import React from 'react';
import { Beaker, Bomb, Building2, Coins, Terminal, Zap } from 'lucide-react';
import type { BombHardwareState, TerminalNetworkState, TowerFloor } from '../../engine/modeActions';
import type { WorldMode } from '../../types/curriculum';

interface WorldStatusStripProps {
  world: WorldMode;
  bombState: BombHardwareState;
  terminalState: TerminalNetworkState;
  towerFloors: TowerFloor[];
  treasureBank: number;
  modeActionsDone: number;
}

/** Persistent world-specific status strip shown above the task card. */
export const WorldStatusStrip: React.FC<WorldStatusStripProps> = ({
  world,
  bombState,
  terminalState,
  towerFloors,
  treasureBank,
  modeActionsDone,
}) => (
  <div className="ui-card mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 font-mono text-xs font-semibold">
    {world === 'classic' && (
      <>
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span>КЛАСИЧНА БЛІЦ-ДУЕЛЬ · КАХУТ-ФОРМАТ</span>
        </div>
        <span className="text-ink-2">Швидкість і точність без 3D-мініігор</span>
      </>
    )}

    {world === 'sapper' && (
      <>
        <div className="flex items-center gap-2">
          <Bomb className="h-4 w-4 text-bad" aria-hidden="true" />
          <span>БОМБА {bombState.serialNumber}</span>
          <span className="text-ink-2">·</span>
          <span className="font-bold tabular-nums">
            {Math.floor(bombState.bombTimerSec / 60)}:
            {String(bombState.bombTimerSec % 60).padStart(2, '0')}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span>Модулів: {bombState.modulesDefused}</span>
          <span className="text-bad">
            Помилки: {bombState.strikes}/{bombState.maxStrikes}
          </span>
        </div>
      </>
    )}

    {world === 'terminal' && (
      <>
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4" aria-hidden="true" />
          <span>ФАЄРВОЛ: {terminalState.firewallIntegrity}%</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {terminalState.layers.map((layer) => (
            <span key={layer.id} className={`ui-tag ${layer.breached ? 'ui-tag-solid' : ''}`}>
              {layer.breached && '✓ '}
              {layer.name}
            </span>
          ))}
        </div>
      </>
    )}

    {world === 'treasure' && (
      <>
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4" aria-hidden="true" />
          <span>СКАРБНИЧКА: +{treasureBank.toLocaleString('uk-UA')} золота</span>
        </div>
        <span className="text-ink-2">Відповідайте точно, щоб відкривати потік скарбів!</span>
      </>
    )}

    {world === 'tower' && (
      <>
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4" aria-hidden="true" />
          <span>ВИСОТА ВЕЖІ: {towerFloors.length - 1} поверхів</span>
        </div>
        <span className="text-ink-2">
          Ширина верхнього блоку: {Math.round(towerFloors[towerFloors.length - 1].width)}%
        </span>
      </>
    )}

    {world === 'bureau' && (
      <>
        <span>ДОШКА СЛІДСТВА · ЗАФІКСОВАНО ДОКАЗІВ: {modeActionsDone}</span>
        <span className="text-ink-2">Кожна формула відкриває нову зачіпку</span>
      </>
    )}

    {world === 'alchemist' && (
      <>
        <span className="flex items-center gap-1.5">
          <Beaker className="h-4 w-4" aria-hidden="true" />
          КРИСТАЛІЗОВАНО ЕЛІКСИРІВ: {modeActionsDone}
        </span>
        <span className="text-ink-2">Стабілізуйте тиск у реакторі після формули</span>
      </>
    )}
  </div>
);
