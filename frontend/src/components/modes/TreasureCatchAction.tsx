import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bomb, Coins, Crown, Gem, Zap } from 'lucide-react';
import {
  createTreasureWave,
  scoreTreasureCatch,
  type TreasureDrop,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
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
  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (!['1', '2', '3', '4', '5'].includes(e.key)) return;
      const lane = Number(e.key) - 1;
      const candidates = drops
        .filter((d) => d.lane === lane && !d.caught && !d.missed && d.yPct > -4 && d.yPct < 96)
        .sort((a, b) => b.yPct - a.yPct);
      if (candidates[0]) {
        handleCatch(candidates[0].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, drops, handleCatch]);

  const timeLeftSec = Math.max(0, (TREASURE_ROUND_MS - elapsedMs) / 1000);

  return (
    <div
      data-testid="mode-action-treasure"
      className="mt-5 rounded-2xl border-2 border-amber-400/70 bg-[#140F07] p-4 text-amber-50 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-amber-400">
          <Coins className="h-4 w-4" />
          СКАРБНИЧКА ВІДКРИТА · НАТИСКАЙТЕ НА СКАРБИ (АБО КЛАВІШІ 1–5)
        </div>
        <div className="flex items-center gap-3 font-mono text-xs font-bold">
          <span className="text-emerald-300">БАНК: +{vaultGold}</span>
          <span className="text-amber-300">КОМБО ×{combo}</span>
          <span className="rounded bg-amber-500 px-2 py-0.5 text-stone-950">
            {timeLeftSec.toFixed(1)} с
          </span>
        </div>
      </div>

      {/* Live Falling Treasure Vault Arena */}
      <div className="relative h-64 w-full overflow-hidden rounded-xl border border-amber-500/35 bg-gradient-to-b from-[#1D1508] via-[#261B0A] to-[#120C04]">
        {/* 5 subtle lane guides */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-5">
          {[1, 2, 3, 4, 5].map((num) => (
            <div
              key={num}
              className="flex flex-col justify-end border-r border-amber-500/10 pb-2 text-center last:border-r-0"
            >
              <span className="font-mono text-[10px] font-bold text-amber-400/40">[{num}]</span>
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
              className={`absolute flex h-12 w-12 items-center justify-center rounded-xl border-2 shadow-lg transition-transform active:scale-90 ${
                item.isTrap
                  ? 'border-red-500 bg-red-950/90 text-red-300 hover:scale-105'
                  : 'border-amber-300 bg-amber-900/90 text-amber-200 hover:scale-110'
              }`}
            >
              {item.kind === 'coin' && <Coins className="h-6 w-6 text-yellow-300" />}
              {item.kind === 'emerald' && <Gem className="h-6 w-6 text-emerald-400" />}
              {item.kind === 'chest' && <Zap className="h-6 w-6 text-amber-300" />}
              {item.kind === 'crown' && <Crown className="h-6 w-6 text-yellow-400" />}
              {item.kind === 'bomb' && <Bomb className="h-6 w-6 text-red-400" />}
              {item.kind === 'boot' && <AlertTriangle className="h-5 w-5 text-stone-300" />}
            </button>
          );
        })}

        {lastPop && (
          <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-lg bg-black/75 px-3 py-1 font-mono text-xs font-bold text-amber-300">
            {lastPop}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-amber-200/80">
        <span>Ловіть монети, смарагди й корони — оминайте червоні пастки!</span>
        <button
          type="button"
          onClick={finishWave}
          className="rounded-lg border border-amber-400/40 px-3 py-1 font-bold text-amber-200 hover:bg-amber-400/15"
        >
          Забрати скарби ({caughtCount})
        </button>
      </div>
    </div>
  );
};
