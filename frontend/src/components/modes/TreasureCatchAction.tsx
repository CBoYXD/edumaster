import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Anchor, Coins, Sparkles } from 'lucide-react';
import { createTreasureVaultItems } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeDifficulty } from '../../types/curriculum';
import { useGameHotkeys } from '../useGameHotkeys';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import {
  mountTreasureVaultScene,
  type GrappleCatchEvent,
  type TreasureVaultHandle,
} from './three/TreasureVaultScene';
import type { ModeActionResult } from './types';

const MAX_LAUNCHES = 3;

/** Treasure trove: 3D chamber with swinging magnetic grapple hook, ×2 prism, and trap barrels. */
export const TreasureCatchAction: React.FC<{
  paused: boolean;
  difficulty?: ModeDifficulty;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, difficulty = 'medium', roundIndex, seed, onComplete }) => {
  const maxLaunches = difficulty === 'easy' ? 4 : difficulty === 'hard' ? 2 : MAX_LAUNCHES;
  const initialItems = useMemo(
    () => createTreasureVaultItems(seed, roundIndex),
    [seed, roundIndex],
  );
  const [vaultGold, setVaultGold] = useState(0);
  const [launchesLeft, setLaunchesLeft] = useState(maxLaunches);
  const [multiplierActive, setMultiplierActive] = useState(false);
  const [caughtCount, setCaughtCount] = useState(0);
  const [lastPop, setLastPop] = useState<string | null>(null);

  const sceneRef = useRef<TreasureVaultHandle | null>(null);
  const goldRef = useRef(0);
  const caughtRef = useRef(0);
  const launchesUsedRef = useRef(0);
  const finishedRef = useRef(false);

  const finishVault = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const finalBonus = Math.max(0, goldRef.current);
    onComplete({
      success: true,
      bonusPoints: finalBonus,
      summaryText: `Скарбничка поповнена: +${finalBonus} золота (піднято ${caughtRef.current} реліквій)!`,
      progressDelta: Math.max(1, caughtRef.current),
    });
  }, [onComplete]);

  const handleLaunchStart = useCallback(() => {
    soundEngine.playClick();
    launchesUsedRef.current += 1;
    setLaunchesLeft(Math.max(0, maxLaunches - launchesUsedRef.current));
  }, [maxLaunches]);

  const handleItemResolved = useCallback(
    (ev: GrappleCatchEvent) => {
      if (finishedRef.current) return;
      setMultiplierActive(ev.nextMultiplierActive);

      if (ev.item.isTrap) {
        soundEngine.playWrong('sapper');
        goldRef.current = Math.max(0, goldRef.current + ev.deltaPoints);
        setVaultGold(goldRef.current);
        setLastPop(`БУМ! ${ev.item.labelUk} (${ev.deltaPoints})`);
      } else {
        caughtRef.current += 1;
        setCaughtCount(caughtRef.current);
        goldRef.current = Math.max(0, goldRef.current + ev.deltaPoints);
        setVaultGold(goldRef.current);
        soundEngine.playCoinPickup(ev.multiplierUsed ? 5 : caughtRef.current);
        setLastPop(
          ev.item.isMultiplier
            ? `Активовано множник ×2 для наступного скарбу!`
            : `+${ev.deltaPoints} (${ev.item.labelUk}${ev.multiplierUsed ? ' ×2!' : ''})`,
        );
      }

      if (launchesUsedRef.current >= maxLaunches) {
        setTimeout(() => finishVault(), 550);
      }
    },
    [finishVault, maxLaunches],
  );

  const handleLaunch = useCallback(() => {
    if (finishedRef.current || launchesUsedRef.current >= maxLaunches) return;
    sceneRef.current?.launchGrapple();
  }, [maxLaunches]);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (paused) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleLaunch();
      }
    },
    [paused, handleLaunch],
  );
  useGameHotkeys(onKey);

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountTreasureVaultScene(ctx, initialItems, {
        onLaunchStart: handleLaunchStart,
        onItemResolved: handleItemResolved,
      });
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [initialItems, handleLaunchStart, handleItemResolved],
  );

  return (
    <div data-testid="mode-action-treasure" className="ui-card mt-5 space-y-3 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="ui-label flex items-center gap-2">
          <Coins className="h-4 w-4 shrink-0 text-mark" />
          3D-СКАРБНИЧКА · ЗАПУСКАЙТЕ ГАК (ПРОБІЛ АБО КЛІК)
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold">
          {multiplierActive && (
            <span className="ui-tag border-fuchsia-400 text-fuchsia-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              МНОЖНИК ×2
            </span>
          )}
          <span className="text-good">БАНК: +{vaultGold}</span>
          <span className="ui-mark">ЗАПУСКІВ: {launchesLeft}</span>
        </div>
      </div>

      <ThreeStage
        paused={paused}
        heightClass="h-64 sm:h-80"
        ariaLabel="3D-підземелля зі скарбами та магнітним гаком"
        onReady={handleStageReady}
      />

      {lastPop && (
        <div role="status" className="ui-notice px-3 py-2 text-center font-mono text-xs font-bold">
          {lastPop}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={launchesLeft <= 0}
          onClick={handleLaunch}
          className="ui-btn ui-btn-gold flex-1"
        >
          <Anchor className="h-4 w-4" aria-hidden="true" />
          Запустити магнітний гак (Space)
        </button>
        <button type="button" onClick={finishVault} className="ui-btn ui-btn-secondary">
          Забрати скарби ({caughtCount})
        </button>
      </div>
    </div>
  );
};
