import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlaskConical, Sparkles } from 'lucide-react';
import {
  evaluateAlchemistSynthesis,
  generateAlchemistPuzzle,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeDifficulty } from '../../types/curriculum';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import { mountAlchemistLabScene, type AlchemistLabHandle } from './three/AlchemistLabScene';
import type { ModeActionResult } from './types';

function clampPct(v: number): number {
  return Math.max(4, Math.min(96, v));
}

/** Alchemist: 3D lab bench with reagent flasks pouring into the crucible to hit both temp & pressure zones. */
export const AlchemistReactorAction: React.FC<{
  paused: boolean;
  difficulty?: ModeDifficulty;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, difficulty = 'medium', roundIndex, seed, onComplete }) => {
  const puzzle = useMemo(() => {
    const base = generateAlchemistPuzzle(roundIndex, seed);
    const pad = difficulty === 'easy' ? 4 : difficulty === 'hard' ? -3 : 0;
    const maxPours = difficulty === 'easy' ? base.maxPours + 1 : difficulty === 'hard' ? Math.max(2, base.maxPours - 1) : base.maxPours;
    return {
      ...base,
      targetTempMin: Math.max(4, base.targetTempMin - pad),
      targetTempMax: Math.min(96, base.targetTempMax + pad),
      targetPressureMin: Math.max(4, base.targetPressureMin - pad),
      targetPressureMax: Math.min(96, base.targetPressureMax + pad),
      maxPours,
    };
  }, [roundIndex, seed, difficulty]);
  const [temp, setTemp] = useState(puzzle.startTemp);
  const [pressure, setPressure] = useState(puzzle.startPressure);
  const [poursLeft, setPoursLeft] = useState(puzzle.maxPours);
  const [resolved, setResolved] = useState<{ success: boolean; message: string } | null>(null);

  const tempRef = useRef(puzzle.startTemp);
  const pressureRef = useRef(puzzle.startPressure);
  const poursRef = useRef(puzzle.maxPours);
  const resolvedRef = useRef(false);
  const sceneRef = useRef<AlchemistLabHandle | null>(null);

  const handlePour = useCallback(
    (idx: number) => {
      if (resolvedRef.current || poursRef.current <= 0) return;
      const r = puzzle.reagents[idx];
      if (!r) return;

      soundEngine.playClick();
      const nextT = clampPct(tempRef.current + r.deltaTemp);
      const nextP = clampPct(pressureRef.current + r.deltaPressure);
      tempRef.current = nextT;
      pressureRef.current = nextP;
      poursRef.current -= 1;

      setTemp(nextT);
      setPressure(nextP);
      setPoursLeft(poursRef.current);

      const inBoth =
        nextT >= puzzle.targetTempMin &&
        nextT <= puzzle.targetTempMax &&
        nextP >= puzzle.targetPressureMin &&
        nextP <= puzzle.targetPressureMax;
      sceneRef.current?.pourFlask(idx, nextT, nextP, inBoth);
    },
    [puzzle],
  );

  const handleLock = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    const res = evaluateAlchemistSynthesis(tempRef.current, pressureRef.current, puzzle);
    sceneRef.current?.setOutcome(res.success);

    if (res.success) soundEngine.playCorrect('alchemist', 4);
    else soundEngine.playWrong('alchemist');
    setResolved(res);
    setTimeout(() => {
      onComplete({
        success: res.success,
        bonusPoints: res.bonusPoints,
        summaryText: res.message,
        progressDelta: res.success ? 1 : 0,
      });
    }, 950);
  };

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountAlchemistLabScene(ctx, puzzle, handlePour);
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [puzzle, handlePour],
  );

  const tempOk = temp >= puzzle.targetTempMin && temp <= puzzle.targetTempMax;
  const pressOk = pressure >= puzzle.targetPressureMin && pressure <= puzzle.targetPressureMax;
  const bothOk = tempOk && pressOk;

  return (
    <div data-testid="mode-action-alchemist" className="ui-card mt-5 space-y-3 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <span className="ui-label flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0 text-mark" />
          3D-ЛАБОРАТОРІЯ · {puzzle.elixirName}
        </span>
        <span className="font-mono text-xs font-bold text-ink-2">
          СПРОБ ВЛИВАННЯ: <strong className="text-ink">{poursLeft}</strong>
        </span>
      </div>

      <ThreeStage
        paused={paused}
        heightClass="h-60 sm:h-72"
        ariaLabel="3D-лабораторія алхіміка з тиглем та трьома колбами"
        onReady={handleStageReady}
      />

      {/* Dual Parameter Gauges: Temperature & Pressure */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="ui-notice p-2.5">
          <div className="mb-1.5 flex items-center justify-between font-mono text-xs font-bold">
            <span>ТЕМПЕРАТУРА: {temp}°</span>
            <span className={tempOk ? 'text-good' : 'text-ink-2'}>
              ЦІЛЬ {puzzle.targetTempMin}–{puzzle.targetTempMax}°
            </span>
          </div>
          <div className="relative h-6 w-full overflow-hidden rounded border border-line bg-page">
            <div
              style={{
                left: `${puzzle.targetTempMin}%`,
                width: `${puzzle.targetTempMax - puzzle.targetTempMin}%`,
              }}
              className="absolute inset-y-0 border-x-2 border-good bg-good/25"
            />
            <div
              style={{ left: `${temp}%` }}
              className="absolute inset-y-0.5 w-2 -translate-x-1/2 rounded-full bg-mark"
            />
          </div>
        </div>

        <div className="ui-notice p-2.5">
          <div className="mb-1.5 flex items-center justify-between font-mono text-xs font-bold">
            <span>ТИСК: {pressure} атм</span>
            <span className={pressOk ? 'text-good' : 'text-ink-2'}>
              ЦІЛЬ {puzzle.targetPressureMin}–{puzzle.targetPressureMax}
            </span>
          </div>
          <div className="relative h-6 w-full overflow-hidden rounded border border-line bg-page">
            <div
              style={{
                left: `${puzzle.targetPressureMin}%`,
                width: `${puzzle.targetPressureMax - puzzle.targetPressureMin}%`,
              }}
              className="absolute inset-y-0 border-x-2 border-good bg-good/25"
            />
            <div
              style={{ left: `${pressure}%` }}
              className="absolute inset-y-0.5 w-2 -translate-x-1/2 rounded-full bg-accent"
            />
          </div>
        </div>
      </div>

      {/* Reagent Buttons synced with 3D flasks */}
      <div className="grid gap-2 sm:grid-cols-3">
        {puzzle.reagents.map((r, idx) => (
          <button
            key={r.id}
            type="button"
            disabled={Boolean(resolved) || poursLeft <= 0}
            onClick={() => handlePour(idx)}
            className="ui-choice !flex-col !items-start !p-3 !text-left"
          >
            <span className="flex items-center gap-2 text-xs font-extrabold">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: r.colorHex }}
                aria-hidden="true"
              />
              {r.name}
            </span>
            <span className="mt-1 font-mono text-[11px] text-ink-2">
              {r.deltaTemp >= 0 ? `+${r.deltaTemp}` : r.deltaTemp}° ·{' '}
              {r.deltaPressure >= 0 ? `+${r.deltaPressure}` : r.deltaPressure} атм
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={Boolean(resolved)}
        onClick={handleLock}
        className={`ui-btn w-full uppercase ${bothOk ? 'ui-btn-gold' : 'ui-btn-primary'}`}
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        {bothOk ? 'Ідеальна зона! Кристалізувати еліксир' : 'Кристалізувати еліксир'}
      </button>

      {resolved && (
        <div
          role="status"
          className={`px-3 py-2.5 text-center text-sm font-bold ${
            resolved.success ? 'ui-notice border-good text-good' : 'ui-alert text-bad'
          }`}
        >
          {resolved.message}
        </div>
      )}
    </div>
  );
};
