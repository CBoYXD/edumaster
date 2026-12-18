import { HintPanel, useArena } from './PlayArena';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, Coins } from 'lucide-react';
import { createRng } from '../../engine/prng';
import { pickTreasureTroveItem, TREASURE_TROVE_DIFFICULTY } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeDifficulty } from '../../types/curriculum';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import {
  mountTreasureVaultScene,
  type TreasureTapEvent,
  type TreasureVaultHandle,
} from './three/TreasureVaultScene';
import type { ModeActionResult } from './types';

export const TreasureCatchAction: React.FC<{
  paused: boolean;
  difficulty?: ModeDifficulty;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, difficulty = 'medium', roundIndex, seed, onComplete }) => {
  const arena = useArena();
  const cfg = TREASURE_TROVE_DIFFICULTY[difficulty];
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const [flat, setFlat] = useState(false);
  const fallback = useCallback(() => setFlat(true), []);
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.durationSec * 1000);
  const [vaultGold, setVaultGold] = useState(0);
  const [treasuresCaught, setTreasuresCaught] = useState(0);

  const [lastPop, setLastPop] = useState<{ text: string; isTrash: boolean } | null>(null);

  const sceneRef = useRef<TreasureVaultHandle | null>(null);
  useEffect(() => {
    if (arena?.hinted) sceneRef.current?.highlightRewards();
  }, [arena?.hinted]);
  useEffect(() => {
    if (started) sceneRef.current?.start();
  }, [started]);
  const goldRef = useRef(0);
  const treasuresRef = useRef(0);
  const trashRef = useRef(0);
  const finishedRef = useRef(false);

  const finishVault = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setDone(true);
    sceneRef.current?.stopSpawning();
    const finalGold = Math.max(0, goldRef.current);
    onComplete({
      success: true,
      bonusPoints: finalGold,
      summaryText: `Скриня: +${finalGold} золота (скарбів: ${treasuresRef.current}, сміття: ${trashRef.current})`,
      progressDelta: Math.max(1, treasuresRef.current),
    });
  }, [onComplete]);

  const flatElapsed = useRef(0);
  const tick = useCallback(
    (seconds: number) => {
      flatElapsed.current = seconds * 1000;
      const remaining = Math.max(0, Math.ceil((cfg.durationSec - seconds) * 10) * 100);
      setTimeLeftMs(remaining);
      if (!remaining) finishVault();
    },
    [cfg.durationSec, finishVault],
  );

  const running = started && !done && !paused;
  useEffect(() => {
    if (!running || !flat) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      flatElapsed.current += 100;
      tick(flatElapsed.current / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, [running, flat, tick]);

  const flatItems = useMemo(() => {
    const rng = createRng(seed ^ (roundIndex * 5381 + 0x7a3e));
    return Array.from(
      { length: Math.ceil((cfg.durationSec * 1000) / cfg.spawnIntervalMs) },
      (_, i) => pickTreasureTroveItem(rng, cfg.trashChance, i),
    );
  }, [cfg, seed, roundIndex]);
  const [caught, setCaught] = useState<string[]>([]);

  const handleHitItem = useCallback((ev: TreasureTapEvent) => {
    if (finishedRef.current) return;
    const nextGold = Math.max(0, goldRef.current + ev.pointsDelta);
    goldRef.current = nextGold;
    setVaultGold(nextGold);
    sceneRef.current?.setChestFill(nextGold);

    if (ev.isTrash) {
      trashRef.current += 1;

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
        { onHitItem: handleHitItem, onTick: tick },
      );
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [seed, roundIndex, difficulty, handleHitItem, tick],
  );

  const pct = Math.max(0, Math.min(100, (timeLeftMs / (cfg.durationSec * 1000)) * 100));

  return (
    <div
      data-testid="mode-action-treasure"
      className="overflow-hidden rounded-xl border border-hair bg-sheet"
    >
      <div className="vault-view">
        {!flat ? (
          <ThreeStage
            paused={paused || done}
            heightClass="h-full"
            ariaLabel="3D-зала з падаючими скарбами та сміттям"
            onUnavailable={fallback}
            onReady={handleStageReady}
          />
        ) : (
          <div className="mx-auto grid h-full max-w-xl grid-cols-2 content-center gap-4 p-4">
            {running &&
              flatItems.map((item, i) => {
                const age = cfg.durationSec * 1000 - timeLeftMs - i * cfg.spawnIntervalMs;
                if (age < 0 || age >= 4 * cfg.spawnIntervalMs || caught.includes(item.id))
                  return null;
                return (
                  <button
                    type="button"
                    className="arena-btn"
                    style={arena?.hinted && !item.isTrash ? { color: '#ffd369' } : undefined}
                    key={item.id}
                    onClick={() => {
                      setCaught((prev) => [...prev, item.id]);
                      handleHitItem({ item, isTrash: item.isTrash, pointsDelta: item.points });
                    }}
                  >
                    {item.labelUk}
                  </button>
                );
              })}
          </div>
        )}
        {done && (
          <div className="vault-start" role="status">
            <span className="text-sm">Зібрано скарбів · {treasuresCaught}</span>
            <strong className="text-3xl text-mark">+{vaultGold} золота</strong>
          </div>
        )}
        {!started && (
          <div className="vault-start">
            <p className="text-center font-semibold">Ловіть скарби, оминайте сміття</p>
            <button
              type="button"
              disabled={paused}
              className="ui-btn ui-btn-gold"
              onClick={() => setStarted(true)}
            >
              <Play size={16} fill="currentColor" /> Почати збір · {cfg.durationSec} с
            </button>
            {!flat && (
              <button
                type="button"
                className="cursor-pointer text-sm underline underline-offset-4"
                onClick={fallback}
              >
                Грати кнопками
              </button>
            )}
          </div>
        )}
      </div>

      <HintPanel>Золоті ореоли позначають предмети, за які ви отримуєте бали.</HintPanel>
      <div className="vault-hud">
        <div className="flex items-center gap-3">
          <Coins size={18} className="text-amber-300" />
          <strong>{vaultGold}</strong>
          <span>{treasuresCaught} скарбів</span>
          <strong className="ml-auto tabular-nums" role="timer">
            {(timeLeftMs / 1000).toFixed(1)} с
          </strong>
        </div>
        <div className="mt-2 h-1 bg-white/20">
          <div className="h-full bg-amber-300" style={{ width: pct + '%' }} />
        </div>
        {lastPop && !done && (
          <div className={lastPop.isTrash ? 'text-red-300' : 'text-emerald-300'} role="status">
            {lastPop.text}
          </div>
        )}
      </div>
      {running && (
        <button type="button" onClick={finishVault} className="arena-btn vault-bank">
          <Check size={16} />
          Забрати скарби (+{vaultGold})
        </button>
      )}
    </div>
  );
};
