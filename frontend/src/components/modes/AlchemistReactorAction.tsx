import React, { useEffect, useMemo, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { evaluateReactorStabilize, generateAlchemistReactor } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeActionResult } from './types';

// Alchemist: interactive reactor pressure stabilization
export const AlchemistReactorAction: React.FC<{
  paused: boolean;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused, roundIndex, seed, onComplete }) => {
  const target = useMemo(() => generateAlchemistReactor(roundIndex, seed), [roundIndex, seed]);
  const [pressure, setPressure] = useState(target.initialPressure);
  const [resolved, setResolved] = useState<{ success: boolean; message: string } | null>(null);

  // Live gentle drift in reactor pressure until player locks it in the golden zone
  useEffect(() => {
    if (paused || resolved) return;
    const id = setInterval(() => {
      setPressure((p) => {
        const drift = p < 50 ? -1.4 : 1.4;
        return Math.max(5, Math.min(95, Number((p + drift).toFixed(1))));
      });
    }, 180);
    return () => clearInterval(id);
  }, [paused, resolved]);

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
    <div data-testid="mode-action-alchemist" className="ui-card mt-5 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <span className="ui-label flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0" />
          РЕАКТОР ДИСТИЛЯЦІЇ · {target.elixirName}
        </span>
        <span
          className={`px-1 font-mono text-xs font-bold ${inZone ? 'bg-emerald-400 text-stone-950' : ''}`}
        >
          ТИСК: {Math.round(pressure)}% (ЗОНА {target.zoneMin}–{target.zoneMax}%)
        </span>
      </div>

      {/* Pressure Gauge */}
      <div className="relative mt-4 h-10 w-full overflow-hidden border border-line bg-sheet-2">
        <div
          style={{
            left: `${target.zoneMin}%`,
            width: `${target.zoneMax - target.zoneMin}%`,
          }}
          className="absolute inset-y-0 border-x-2 border-emerald-600 bg-emerald-500/35"
        />
        <div
          style={{ left: `${pressure}%` }}
          className="absolute inset-y-1 w-2 -translate-x-1/2 rounded-full bg-ink"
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
          className="ui-btn ui-btn-secondary flex-1"
        >
          − Стравити пару
        </button>
        <button
          type="button"
          disabled={Boolean(resolved)}
          onClick={handleLock}
          className={`ui-btn ui-btn-primary flex-1 uppercase ${
            inZone ? '!border-emerald-400 !bg-emerald-400 !text-stone-950' : ''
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
          className="ui-btn ui-btn-secondary flex-1"
        >
          + Додати жар
        </button>
      </div>

      {resolved && (
        <div
          role="status"
          className={`mt-3 px-3 py-2.5 text-center text-sm font-bold ${
            resolved.success ? 'ui-notice' : 'ui-alert'
          }`}
        >
          {resolved.message}
        </div>
      )}
    </div>
  );
};
