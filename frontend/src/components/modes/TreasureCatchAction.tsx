import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Coins, Skull, Trash2 } from 'lucide-react';
import { TREASURE_TROVE_DIFFICULTY } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeDifficulty } from '../../types/curriculum';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import {
  mountTreasureVaultScene,
  type TreasureTapEvent,
  type TreasureVaultHandle,
} from './three/TreasureVaultScene';
import type { ModeActionResult } from './types';

/** Kahoot! Treasure Trove 1-to-1: click falling gems/coins/golden skulls into the chest, avoid trash. */
export const TreasureCatchAction: React.FC<{
  paused: boolean;
  difficulty?: ModeDifficulty;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, difficulty = 'medium', roundIndex, seed, onComplete }) => {
  const cfg = TREASURE_TROVE_DIFFICULTY[difficulty];
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.durationSec * 1000);
  const [vaultGold, setVaultGold] = useState(0);
  const [treasuresCaught, setTreasuresCaught] = useState(0);
  const [trashHit, setTrashHit] = useState(0);
  const [lastPop, setLastPop] = useState<{ text: string; isTrash: boolean } | null>(null);

  const sceneRef = useRef<TreasureVaultHandle | null>(null);
  const goldRef = useRef(0);
  const treasuresRef = useRef(0);
  const trashRef = useRef(0);
  const finishedRef = useRef(false);

  const finishVault = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    sceneRef.current?.stopSpawning();
    const finalGold = Math.max(0, goldRef.current);
    onComplete({
      success: true,
      bonusPoints: finalGold,
      summaryText: `Скриня: +${finalGold} золота (скарбів: ${treasuresRef.current}, сміття: ${trashRef.current})`,
      progressDelta: Math.max(1, treasuresRef.current),
    });
  }, [onComplete]);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setTimeLeftMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(id);
          sceneRef.current?.stopSpawning();
          window.setTimeout(() => finishVault(), 420);
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [paused, finishVault]);

  const handleHitItem = useCallback((ev: TreasureTapEvent) => {
    if (finishedRef.current) return;
    const nextGold = Math.max(0, goldRef.current + ev.pointsDelta);
    goldRef.current = nextGold;
    setVaultGold(nextGold);
    sceneRef.current?.setChestFill(nextGold);

    if (ev.isTrash) {
      trashRef.current += 1;
      setTrashHit(trashRef.current);
      soundEngine.playWrong('sapper');
      setLastPop({
        text: `${ev.pointsDelta} · ${ev.item.labelUk}! Не чіпайте сміття!`,
        isTrash: true,
      });
    } else {
      treasuresRef.current += 1;
      setTreasuresCaught(treasuresRef.current);
      soundEngine.playCoinPickup(Math.min(6, treasuresRef.current));
      setLastPop({
        text: `+${ev.pointsDelta} · ${ev.item.labelUk}`,
        isTrash: false,
      });
    }
  }, []);

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountTreasureVaultScene(
        ctx,
        { seed, roundIndex, difficulty },
        { onHitItem: handleHitItem },
      );
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [seed, roundIndex, difficulty, handleHitItem],
  );

  const pct = Math.max(0, Math.min(100, (timeLeftMs / (cfg.durationSec * 1000)) * 100));

  return (
    <div
      data-testid="mode-action-treasure"
      className="mt-5 overflow-hidden rounded-xl border border-hair bg-sheet"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair bg-well px-4 py-2.5">
        <div className="ui-label flex items-center gap-2 text-ink-2">
          <Coins className="h-3.5 w-3.5 shrink-0 text-mark" />
          3D-скарбничка · Збирайте скарби, уникайте сміття
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs font-semibold">
          <span className="text-good">СКРИНЯ: +{vaultGold}</span>
          <span className="text-ink-2">Скарбів: {treasuresCaught}</span>
          {trashHit > 0 && <span className="text-bad">Сміття: {trashHit}</span>}
          <span className="ui-mark tabular-nums">{(timeLeftMs / 1000).toFixed(1)} с</span>
        </div>
      </div>

      {/* Countdown bar */}
      <div className="h-1 w-full overflow-hidden bg-hair">
        <div
          className="h-full bg-mark transition-[width] duration-100"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="space-y-3.5 p-3.5 sm:p-5">
        <ThreeStage
          paused={paused}
          heightClass="h-64 sm:h-80"
          ariaLabel="3D-зала з падаючими скарбами та сміттям"
          onReady={handleStageReady}
        />

        {lastPop && (
          <div
            role="status"
            className={`px-3 py-2 text-center font-mono text-xs font-semibold ${
              lastPop.isTrash ? 'ui-alert text-bad' : 'ui-notice text-good'
            }`}
          >
            {lastPop.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-ink-2">
            <span className="inline-flex items-center gap-1 font-medium text-mark">
              <Skull className="h-3.5 w-3.5" aria-hidden="true" />
              Золотий череп +60
            </span>
            <span className="text-ink-3">·</span>
            <span>Монети й самоцвіти +15..+45</span>
            <span className="text-ink-3">·</span>
            <span className="inline-flex items-center gap-1 font-medium text-bad">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Сміття −25
            </span>
          </div>

          <button
            type="button"
            onClick={finishVault}
            className="ui-btn ui-btn-secondary !min-h-8 !px-3 !text-xs"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Забрати скарби (+{vaultGold})
          </button>
        </div>
      </div>
    </div>
  );
};
