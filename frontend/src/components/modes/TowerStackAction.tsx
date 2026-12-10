import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2 } from 'lucide-react';
import { evaluateTowerDrop, type TowerFloor } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeActionResult } from './types';

// Tallest tower (вежа — kahoot interactive block stacking)
export const TowerStackAction: React.FC<{
  paused: boolean;
  towerFloors: TowerFloor[];
  roundIndex: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, towerFloors, roundIndex, onComplete }) => {
  const prevTop = towerFloors[towerFloors.length - 1];
  const [movingX, setMovingX] = useState(10);
  const xRef = useRef(10);
  const dirRef = useRef(1);
  const [droppedResult, setDroppedResult] = useState<{
    landed: boolean;
    perfect: boolean;
    message: string;
    newFloor: TowerFloor | null;
  } | null>(null);

  const speedPctPerSec = Math.min(72, 36 + roundIndex * 4);

  useEffect(() => {
    if (paused || droppedResult) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      let next = xRef.current + dirRef.current * speedPctPerSec * dt;
      const maxLeft = 100 - prevTop.width;
      if (next >= maxLeft) {
        next = maxLeft;
        dirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        dirRef.current = 1;
      }
      xRef.current = next;
      setMovingX(next);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [paused, droppedResult, prevTop.width, speedPctPerSec]);

  const handleDrop = useCallback(() => {
    if (droppedResult) return;
    const outcome = evaluateTowerDrop(prevTop, xRef.current, prevTop.width);
    if (outcome.landed) {
      soundEngine.playTowerLand(outcome.perfect);
    } else {
      soundEngine.playWrong('tower');
    }
    setDroppedResult({
      landed: outcome.landed,
      perfect: outcome.perfect,
      message: outcome.message,
      newFloor: outcome.newFloor,
    });
    setTimeout(() => {
      onComplete({
        success: outcome.landed,
        bonusPoints: outcome.pointsAwarded,
        summaryText: outcome.message,
        progressDelta: outcome.landed ? 1 : 0,
        newTowerFloor: outcome.newFloor,
      });
    }, 850);
  }, [droppedResult, prevTop, onComplete]);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleDrop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, handleDrop]);

  const visibleFloors = [
    ...towerFloors.slice(-6),
    ...(droppedResult?.newFloor ? [droppedResult.newFloor] : []),
  ];

  return (
    <div
      data-testid="mode-action-tower"
      className="mt-5 rounded-2xl border-2 border-indigo-400/70 bg-[#0B0F20] p-5 text-indigo-50 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-indigo-300">
          <Building2 className="h-4 w-4" />
          ВЕЖА · СКИНЬТЕ БЛОК У РУСІ (ПРОБІЛ АБО КЛІК)
        </div>
        <span className="font-mono text-xs font-bold text-amber-300">
          ВИСОТА: {towerFloors.length - 1 + (droppedResult?.landed ? 1 : 0)} ПОВЕРХІВ
        </span>
      </div>

      {/* Interactive Skyscraper Stack Stage */}
      <div className="relative flex h-56 flex-col justify-end overflow-hidden rounded-xl border border-indigo-500/30 bg-gradient-to-b from-[#0C1229] via-[#151E42] to-[#1E293B] p-4">
        {/* Subtle vertical snap target guides */}
        <div
          aria-hidden="true"
          style={{ left: `${prevTop.x}%`, width: `${prevTop.width}%` }}
          className="pointer-events-none absolute inset-y-3 border-x border-dashed border-amber-300/20"
        />
        {/* Moving crane block */}
        {!droppedResult && (
          <div className="relative mb-3 h-7 w-full">
            <div
              style={{ left: `${movingX}%`, width: `${prevTop.width}%` }}
              className="absolute top-0 h-7 rounded-md border-2 border-amber-300 bg-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.5)]"
            />
          </div>
        )}

        {/* Stacked Tower Floors */}
        <div className="flex flex-col-reverse gap-1">
          {visibleFloors.map((fl) => (
            <div key={fl.floor} className="relative h-6 w-full">
              <div
                style={{
                  left: `${fl.x}%`,
                  width: `${fl.width}%`,
                  backgroundColor: fl.hue,
                }}
                className="absolute top-0 flex h-6 items-center justify-center rounded-sm border border-white/25 font-mono text-[10px] font-bold text-white shadow-md"
              >
                {fl.floor === 0 ? 'ФУНДАМЕНТ' : `ПОВЕРХ ${fl.floor}`}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {droppedResult ? (
          <div
            role="status"
            className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-bold ${
              droppedResult.landed
                ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200'
                : 'border-red-400/50 bg-red-950/50 text-red-200'
            }`}
          >
            {droppedResult.message}
          </div>
        ) : (
          <button
            type="button"
            data-testid="tower-drop-btn"
            onClick={handleDrop}
            className="w-full rounded-xl bg-amber-400 py-3.5 font-mono text-sm font-extrabold uppercase tracking-wider text-stone-950 hover:bg-amber-300 active:scale-[0.99]"
          >
            СКИНУТИ БЛОК НА ВЕЖУ (SPACE)
          </button>
        )}
      </div>
    </div>
  );
};
