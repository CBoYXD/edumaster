import React, { useEffect, useMemo, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { evaluateReactorStabilize, generateAlchemistReactor } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeActionResult } from './types';

// Alchemist: interactive reactor pressure stabilization
export const AlchemistReactorAction: React.FC<{
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ roundIndex, seed, onComplete }) => {
  const target = useMemo(() => generateAlchemistReactor(roundIndex, seed), [roundIndex, seed]);
  const [pressure, setPressure] = useState(target.initialPressure);
  const [resolved, setResolved] = useState<{ success: boolean; message: string } | null>(null);

  // Live gentle drift in reactor pressure until player locks it in the golden zone
  useEffect(() => {
    if (resolved) return;
    const id = setInterval(() => {
      setPressure((p) => {
        const drift = p < 50 ? -1.4 : 1.4;
        return Math.max(5, Math.min(95, Number((p + drift).toFixed(1))));
      });
    }, 180);
    return () => clearInterval(id);
  }, [resolved]);

  const handleLock = () => {
    if (resolved) return;
    const res = evaluateReactorStabilize(pressure, target);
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
    }, 850);
  };

  const inZone = pressure >= target.zoneMin && pressure <= target.zoneMax;

  return (
    <div
      data-testid="mode-action-alchemist"
      className="mt-5 rounded-2xl border-2 border-amber-400/60 bg-[#0D1613] p-5 text-amber-50 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-amber-500/25 pb-3">
        <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-amber-300">
          <FlaskConical className="h-4 w-4" />
          РЕАКТОР ДИСТИЛЯЦІЇ · {target.elixirName}
        </span>
        <span
          className={`font-mono text-xs font-bold ${inZone ? 'text-emerald-300' : 'text-amber-300'}`}
        >
          ТИСК: {Math.round(pressure)}% (ЗОНА {target.zoneMin}–{target.zoneMax}%)
        </span>
      </div>

      {/* Pressure Gauge */}
      <div className="relative mt-4 h-10 w-full overflow-hidden rounded-xl border border-amber-500/30 bg-black/60">
        <div
          style={{
            left: `${target.zoneMin}%`,
            width: `${target.zoneMax - target.zoneMin}%`,
          }}
          className="absolute inset-y-0 border-x-2 border-emerald-400 bg-emerald-500/25"
        />
        <div
          style={{ left: `${pressure}%` }}
          className="absolute inset-y-1 w-2 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_12px_#FCD34D]"
        />
      </div>

      {/* Wraps on narrow screens: «КРИСТАЛІЗУВАТИ» does not fit a third of a phone. */}
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={Boolean(resolved)}
          onClick={() => {
            soundEngine.playClick();
            setPressure((p) => Math.max(5, p - 12));
          }}
          className="min-h-11 flex-1 rounded-xl border border-sky-400/40 bg-sky-950/60 px-3 py-2.5 text-xs font-bold text-sky-200 hover:bg-sky-900/70"
        >
          − Стравити пару
        </button>
        <button
          type="button"
          disabled={Boolean(resolved)}
          onClick={handleLock}
          className={`min-h-11 flex-1 rounded-xl px-3 py-2.5 text-xs font-extrabold uppercase ${
            inZone
              ? 'bg-emerald-400 text-stone-950 hover:bg-emerald-300'
              : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
          }`}
        >
          Кристалізувати
        </button>
        <button
          type="button"
          disabled={Boolean(resolved)}
          onClick={() => {
            soundEngine.playClick();
            setPressure((p) => Math.min(95, p + 12));
          }}
          className="min-h-11 flex-1 rounded-xl border border-orange-400/40 bg-orange-950/60 px-3 py-2.5 text-xs font-bold text-orange-200 hover:bg-orange-900/70"
        >
          + Додати жар
        </button>
      </div>

      {resolved && (
        <div className="mt-3 text-center text-sm font-bold text-amber-200">{resolved.message}</div>
      )}
    </div>
  );
};
