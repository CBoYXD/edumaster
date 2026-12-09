import React from 'react';
import { Beaker, Bomb, Building2, Coins, Terminal } from 'lucide-react';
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
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-black/35 px-4 py-2.5 font-mono text-xs">
    {world === 'sapper' && (
      <>
        <div className="flex items-center gap-2 text-red-300">
          <Bomb className="h-4 w-4 text-red-400" />
          <span>БОМБА {bombState.serialNumber}</span>
          <span className="text-zinc-500">·</span>
          <span className="font-bold text-amber-300 tabular-nums">
            {Math.floor(bombState.bombTimerSec / 60)}:
            {String(bombState.bombTimerSec % 60).padStart(2, '0')}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-emerald-300">Модулів: {bombState.modulesDefused}</span>
          <span className="text-red-300">
            Помилки: {bombState.strikes}/{bombState.maxStrikes}
          </span>
        </div>
      </>
    )}

    {world === 'terminal' && (
      <>
        <div className="flex items-center gap-2 text-emerald-300">
          <Terminal className="h-4 w-4" />
          <span>ФАЄРВОЛ: {terminalState.firewallIntegrity}%</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {terminalState.layers.map((layer) => (
            <span
              key={layer.id}
              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                layer.breached
                  ? 'bg-emerald-500 text-stone-950'
                  : 'border border-emerald-500/30 text-emerald-300/70'
              }`}
            >
              {layer.name}
            </span>
          ))}
        </div>
      </>
    )}

    {world === 'treasure' && (
      <>
        <div className="flex items-center gap-2 text-amber-300">
          <Coins className="h-4 w-4" />
          <span>СКАРБНИЧКА: +{treasureBank.toLocaleString('uk-UA')} золота</span>
        </div>
        <span className="text-amber-200/80">Відповідайте точно, щоб відкривати потік скарбів!</span>
      </>
    )}

    {world === 'tower' && (
      <>
        <div className="flex items-center gap-2 text-indigo-200">
          <Building2 className="h-4 w-4 text-amber-300" />
          <span>ВИСОТА ВЕЖІ: {towerFloors.length - 1} поверхів</span>
        </div>
        <span className="text-indigo-200/80">
          Ширина верхнього блоку: {Math.round(towerFloors[towerFloors.length - 1].width)}%
        </span>
      </>
    )}

    {world === 'bureau' && (
      <>
        <span className="text-amber-300">
          ДОШКА СЛІДСТВА · ЗАФІКСОВАНО ДОКАЗІВ: {modeActionsDone}
        </span>
        <span className="text-stone-300">Кожна формула відкриває нову зачіпку</span>
      </>
    )}

    {world === 'alchemist' && (
      <>
        <span className="flex items-center gap-1.5 text-amber-300">
          <Beaker className="h-4 w-4" />
          КРИСТАЛІЗОВАНО ЕЛІКСИРІВ: {modeActionsDone}
        </span>
        <span className="text-emerald-300/80">Стабілізуйте тиск у реакторі після формули</span>
      </>
    )}
  </div>
);
