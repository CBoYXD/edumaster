import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Building2 } from 'lucide-react';
import { evaluateTowerDrop, type TowerFloor } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeDifficulty } from '../../types/curriculum';
import { useGameHotkeys } from '../useGameHotkeys';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import { mountTower3DScene, type Tower3DHandle } from './three/Tower3DScene';
import type { ModeActionResult } from './types';

/** Tallest tower: 3D crane block drop with real overhanging slice physics. */
export const TowerStackAction: React.FC<{
  paused: boolean;
  difficulty?: ModeDifficulty;
  towerFloors: TowerFloor[];
  roundIndex: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, difficulty = 'medium', towerFloors, roundIndex, onComplete }) => {
  const prevTop = towerFloors[towerFloors.length - 1];
  const xRef = useRef(10);
  const dirRef = useRef(1);
  const sceneRef = useRef<Tower3DHandle | null>(null);
  const droppedRef = useRef(false);

  const [droppedResult, setDroppedResult] = useState<{
    landed: boolean;
    perfect: boolean;
    message: string;
    newFloor: TowerFloor | null;
  } | null>(null);

  const speedMult = difficulty === 'easy' ? 0.72 : difficulty === 'hard' ? 1.38 : 1;
  const speedPctPerSec = Math.min(92, (36 + roundIndex * 4) * speedMult);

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
      sceneRef.current?.setMovingX(next);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [paused, droppedResult, prevTop.width, speedPctPerSec]);

  const handleDrop = useCallback(() => {
    if (droppedRef.current) return;
    droppedRef.current = true;
    const movingX = xRef.current;
    const outcome = evaluateTowerDrop(prevTop, movingX, prevTop.width);
    sceneRef.current?.triggerDrop({
      movingX,
      movingWidth: prevTop.width,
      landed: outcome.landed,
      perfect: outcome.perfect,
      newFloor: outcome.newFloor,
    });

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
    }, 950);
  }, [prevTop, onComplete]);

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

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountTower3DScene(ctx, towerFloors, handleDrop);
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [towerFloors, handleDrop],
  );

  return (
    <div data-testid="mode-action-tower" className="ui-card mt-5 space-y-3 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="ui-label flex items-center gap-2">
          <Building2 className="h-4 w-4 shrink-0 text-accent" />
          3D-ВЕЖА · СКИНЬТЕ БЛОК У РУСІ (ПРОБІЛ АБО КЛІК ПО СЦЕНІ)
        </div>
        <span className="font-mono text-xs font-bold text-mark">
          ВИСОТА: {towerFloors.length - 1 + (droppedResult?.landed ? 1 : 0)} ПОВЕРХІВ
        </span>
      </div>

      <ThreeStage
        paused={paused}
        heightClass="h-64 sm:h-80"
        ariaLabel="3D-будівництво вежі краном"
        onReady={handleStageReady}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {droppedResult ? (
          <div
            role="status"
            className={`flex-1 px-3 py-2.5 text-sm font-bold ${
              droppedResult.landed ? 'ui-notice border-good text-good' : 'ui-alert text-bad'
            }`}
          >
            {droppedResult.message}
          </div>
        ) : (
          <button
            type="button"
            data-testid="tower-drop-btn"
            onClick={handleDrop}
            className="ui-btn ui-btn-gold min-h-12 w-full uppercase"
          >
            Скинути блок на вежу (Space)
          </button>
        )}
      </div>
    </div>
  );
};
