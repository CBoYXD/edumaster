import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2 } from 'lucide-react';
import { evaluateTowerDrop, type TowerFloor } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import { useGameHotkeys } from '../useGameHotkeys';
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

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (paused) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleDrop();
      }
    },
    [paused, handleDrop],
  );
  useGameHotkeys(onKey);

  const visibleFloors = [
    ...towerFloors.slice(-6),
    ...(droppedResult?.newFloor ? [droppedResult.newFloor] : []),
  ];

  return (
    <div data-testid="mode-action-tower" className="ui-card mt-5 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="ui-label flex items-center gap-2">
          <Building2 className="h-4 w-4 shrink-0" />
          ВЕЖА · СКИНЬТЕ БЛОК У РУСІ (ПРОБІЛ АБО КЛІК)
        </div>
        <span className="font-mono text-xs font-bold">
          ВИСОТА: {towerFloors.length - 1 + (droppedResult?.landed ? 1 : 0)} ПОВЕРХІВ
        </span>
      </div>

      {/* Interactive Skyscraper Stack Stage */}
      <div className="relative flex h-56 flex-col justify-end overflow-hidden border border-line bg-sheet-2 p-4">
        {/* Subtle vertical snap target guides */}
        <div
          aria-hidden="true"
          style={{ left: `${prevTop.x}%`, width: `${prevTop.width}%` }}
          className="pointer-events-none absolute inset-y-3 border-x border-dashed border-line"
        />
        {/* Moving crane block */}
        {!droppedResult && (
          <div className="relative mb-3 h-7 w-full">
            <div
              style={{ left: `${movingX}%`, width: `${prevTop.width}%` }}
              className="absolute top-0 h-7 rounded-sm border-2 border-ink bg-mark"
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
                className="absolute top-0 flex h-6 items-center justify-center rounded-sm border border-ink"
              >
                {/* On its own plate: white on the block colours is too faint to read. */}
                <span className="whitespace-nowrap rounded-sm bg-sheet px-1 font-mono text-[10px] font-bold leading-4">
                  {fl.floor === 0 ? 'ФУНДАМЕНТ' : `ПОВЕРХ ${fl.floor}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {droppedResult ? (
          <div
            role="status"
            className={`flex-1 px-3 py-2.5 text-sm font-bold ${
              droppedResult.landed ? 'ui-notice' : 'ui-alert'
            }`}
          >
            {droppedResult.message}
          </div>
        ) : (
          <button
            type="button"
            data-testid="tower-drop-btn"
            onClick={handleDrop}
            className="ui-btn ui-btn-primary min-h-12 w-full uppercase"
          >
            СКИНУТИ БЛОК НА ВЕЖУ (SPACE)
          </button>
        )}
      </div>
    </div>
  );
};
