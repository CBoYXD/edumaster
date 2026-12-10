import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bomb, Coins, Crown, Gem, Zap } from 'lucide-react';
import {
  createTreasureWave,
  scoreTreasureCatch,
  type TreasureDrop,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import { useGameHotkeys } from '../useGameHotkeys';
import type { ModeActionResult } from './types';

// Treasure trove (скарбничка — kahoot interactive loot catching)
const TREASURE_ROUND_MS = 5500;

export const TreasureCatchAction: React.FC<{
  paused: boolean;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, roundIndex, seed, onComplete }) => {
  const [drops, setDrops] = useState<TreasureDrop[]>(() =>
    createTreasureWave(seed, roundIndex, 11),
  );
  const [elapsedMs, setElapsedMs] = useState(0);
  const [vaultGold, setVaultGold] = useState(0);
  const [combo, setCombo] = useState(0);
  const [caughtCount, setCaughtCount] = useState(0);
  const [lastPop, setLastPop] = useState<string | null>(null);
  const finishedRef = useRef(false);
  const goldRef = useRef(0);
  const caughtRef = useRef(0);
  const elapsedRef = useRef(0);

  const finishWave = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const finalBonus = Math.max(0, goldRef.current);
    onComplete({
      success: true,
      bonusPoints: finalBonus,
      summaryText: `Скарбничка поповнена: +${finalBonus} очок (зібрано ${caughtRef.current} скарбів)!`,
      progressDelta: Math.max(1, caughtRef.current),
    });
  }, [onComplete]);

  // Smooth clamped rAF simulation for falling treasures
  useEffect(() => {
    if (paused) return;
    let rafId = 0;
    let lastTime = performance.now();
    let totalElapsed = elapsedRef.current;

    const tick = (now: number) => {
      const dtSec = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      totalElapsed += dtSec * 1000;
      elapsedRef.current = totalElapsed;
      setElapsedMs(totalElapsed);

      setDrops((prev) =>
        prev.map((item) => {
          if (item.caught || item.missed) return item;
          if (totalElapsed < item.spawnAtMs) return item;
          const nextY = item.yPct + item.speedPctPerSec * dtSec;
          if (nextY >= 102) {
            return { ...item, yPct: 102, missed: true };
          }
          return { ...item, yPct: nextY };
        }),
      );

      if (totalElapsed >= TREASURE_ROUND_MS) {
        finishWave();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, finishWave]);

  const handleCatch = useCallback(
    (dropId: string) => {
      if (finishedRef.current) return;
      setDrops((prev) => {
        const target = prev.find((d) => d.id === dropId);
        if (!target || target.caught || target.missed) return prev;
        const outcome = scoreTreasureCatch(target, combo);
        setCombo(outcome.nextCombo);
        setVaultGold((g) => {
          const next = Math.max(0, g + outcome.deltaPoints);
          goldRef.current = next;
          return next;
        });
        if (!outcome.isTrap) {
          caughtRef.current += 1;
          setCaughtCount(caughtRef.current);
          soundEngine.playCoinPickup(outcome.nextCombo);
        } else {
          soundEngine.playWrong('sapper');
        }
        setLastPop(outcome.text);
        return prev.map((d) => (d.id === dropId ? { ...d, caught: true } : d));
      });
    },
    [combo],
  );

  // Keyboard 1-5 to catch lowest active item in lane
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (paused) return;
      if (!['1', '2', '3', '4', '5'].includes(e.key)) return;
      const lane = Number(e.key) - 1;
      const candidates = drops
        .filter((d) => d.lane === lane && !d.caught && !d.missed && d.yPct > -4 && d.yPct < 96)
        .sort((a, b) => b.yPct - a.yPct);
      if (candidates[0]) {
        handleCatch(candidates[0].id);
      }
    },
    [paused, drops, handleCatch],
  );
  useGameHotkeys(onKey);

  const timeLeftSec = Math.max(0, (TREASURE_ROUND_MS - elapsedMs) / 1000);

  return (
    <div data-testid="mode-action-treasure" className="ui-card mt-5 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="ui-label flex items-center gap-2">
          <Coins className="h-4 w-4 shrink-0" />
          СКАРБНИЧКА ВІДКРИТА · НАТИСКАЙТЕ НА СКАРБИ (АБО КЛАВІШІ 1–5)
        </div>
        <div className="flex items-center gap-3 font-mono text-xs font-bold">
          <span className="text-good">БАНК: +{vaultGold}</span>
          <span>КОМБО ×{combo}</span>
          <span className="ui-mark py-0.5 tabular-nums">{timeLeftSec.toFixed(1)} с</span>
        </div>
      </div>

      {/* Live Falling Treasure Vault Arena */}
      <div className="relative h-64 w-full overflow-hidden border border-line bg-sheet-2">
        {/* 5 subtle lane guides */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-5">
          {[1, 2, 3, 4, 5].map((num) => (
            <div
              key={num}
              className="flex flex-col justify-end border-r border-hair pb-2 text-center last:border-r-0"
            >
              <span className="font-mono text-xs font-bold text-ink-2">[{num}]</span>
            </div>
          ))}
        </div>

        {/* Active falling loot buttons */}
        {drops.map((item) => {
          if (item.caught || item.missed || elapsedMs < item.spawnAtMs) return null;
          const leftPct = item.lane * 20 + 10;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleCatch(item.id)}
              aria-label={item.labelUk}
              style={{
                left: `${leftPct}%`,
                top: `${item.yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute flex h-12 w-12 items-center justify-center rounded-[var(--ui-radius)] transition-transform active:scale-90 ${
                item.isTrap
                  ? 'border-[3px] border-dashed border-bad bg-sheet text-bad hover:scale-105'
                  : 'border-2 border-ink bg-mark text-on-mark hover:scale-110'
              }`}
            >
              {item.kind === 'coin' && <Coins className="h-6 w-6" />}
              {item.kind === 'emerald' && <Gem className="h-6 w-6" />}
              {item.kind === 'chest' && <Zap className="h-6 w-6" />}
              {item.kind === 'crown' && <Crown className="h-6 w-6" />}
              {item.kind === 'bomb' && <Bomb className="h-6 w-6" />}
              {item.kind === 'boot' && <AlertTriangle className="h-5 w-5" />}
            </button>
          );
        })}

        {lastPop && (
          <div className="ui-tag ui-tag-solid pointer-events-none absolute left-1/2 top-3 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 font-mono">
            {lastPop}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-ink-2">
          Ловіть монети, смарагди й корони — оминайте червоні пастки!
        </span>
        <button type="button" onClick={finishWave} className="ui-btn ui-btn-secondary">
          Забрати скарби ({caughtCount})
        </button>
      </div>
    </div>
  );
};
