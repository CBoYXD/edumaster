import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Scissors } from 'lucide-react';
import {
  evaluateSapperSwitches,
  evaluateSapperWireCut,
  generateSapperChallenge,
  type BombHardwareState,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeActionResult } from './types';

// Sapper: real wire cutter & switch bank bomb defusal
export const SapperDefusalAction: React.FC<{
  bombState: BombHardwareState;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ bombState, roundIndex, seed, onComplete }) => {
  const challenge = useMemo(
    () => generateSapperChallenge(bombState, roundIndex, seed),
    [bombState, roundIndex, seed],
  );
  const [cutWireId, setCutWireId] = useState<number | null>(null);
  const [switches, setSwitches] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);
  const [resolved, setResolved] = useState<{ success: boolean; message: string } | null>(null);

  const handleCutWire = (wireIndex: number) => {
    if (resolved || challenge.kind !== 'wires') return;
    setCutWireId(wireIndex);
    const res = evaluateSapperWireCut(challenge, wireIndex);
    if (res.success) {
      soundEngine.playWireSnip();
    } else {
      soundEngine.playWrong('sapper');
    }
    setResolved({ success: res.success, message: res.message });
    setTimeout(() => {
      onComplete({
        success: res.success,
        bonusPoints: res.bonusPoints,
        summaryText: res.message,
        progressDelta: res.success ? 1 : 0,
        sapperStrike: res.strikeAdded,
        sapperTimeDeltaSec: res.timeDeltaSec,
      });
    }, 850);
  };

  const handleSubmitSwitches = () => {
    if (resolved || challenge.kind !== 'switches') return;
    const res = evaluateSapperSwitches(challenge, switches);
    if (res.success) {
      soundEngine.playWireSnip();
    } else {
      soundEngine.playWrong('sapper');
    }
    setResolved({ success: res.success, message: res.message });
    setTimeout(() => {
      onComplete({
        success: res.success,
        bonusPoints: res.bonusPoints,
        summaryText: res.message,
        progressDelta: res.success ? 1 : 0,
        sapperStrike: res.strikeAdded,
        sapperTimeDeltaSec: res.timeDeltaSec,
      });
    }, 850);
  };

  return (
    <div
      data-testid="mode-action-sapper"
      className="mt-5 rounded-2xl border-2 border-red-500/60 bg-[#121317] p-5 text-zinc-100 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-700 pb-3">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-red-400">
          <Scissors className="h-4 w-4" />
          АКТИВНИЙ МОДУЛЬ БОМБИ · ВИКОНАЙТЕ ЗНЕШКОДЖЕННЯ
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-300">
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-amber-300">
            СЕРІЙНИК: {bombState.serialNumber} ({bombState.lastDigitEven ? 'ПАРНА' : 'НЕПАРНА'})
          </span>
          <span className="rounded bg-zinc-800 px-2 py-0.5">ІНДИКАТОР: {bombState.indicator}</span>
        </div>
      </div>

      {challenge.kind === 'wires' ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-sm font-semibold text-amber-200">
            {challenge.ruleText}
          </div>

          <div className="space-y-2.5 rounded-xl border border-zinc-700 bg-[#0B0C0F] p-4">
            {challenge.wires.map((wire, idx) => {
              const isCut = cutWireId === idx;
              return (
                <button
                  key={wire.id}
                  type="button"
                  disabled={Boolean(resolved)}
                  onClick={() => handleCutWire(idx)}
                  data-testid={`sapper-wire-${idx}`}
                  className={`group flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
                    isCut
                      ? resolved?.success
                        ? 'border-emerald-500 bg-emerald-950/40'
                        : 'border-red-500 bg-red-950/50'
                      : 'border-zinc-800 bg-zinc-900/80 hover:border-amber-400 hover:bg-zinc-800'
                  }`}
                >
                  <span className="w-6 font-mono text-xs font-bold text-zinc-400">#{idx + 1}</span>
                  <span className="w-24 text-xs font-bold text-zinc-200">{wire.labelUk}</span>
                  <div className="relative flex-1">
                    <svg viewBox="0 0 260 18" className="h-4 w-full overflow-visible">
                      {isCut ? (
                        <>
                          <path
                            d="M0 9 Q 55 3, 112 10"
                            fill="none"
                            stroke={wire.hex}
                            strokeWidth="6"
                            strokeLinecap="round"
                          />
                          <path
                            d="M148 10 Q 205 15, 260 9"
                            fill="none"
                            stroke={wire.hex}
                            strokeWidth="6"
                            strokeLinecap="round"
                          />
                        </>
                      ) : (
                        <path
                          d="M0 9 Q 65 3, 130 9 T 260 9"
                          fill="none"
                          stroke={wire.hex}
                          strokeWidth="6"
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                  </div>
                  <span className="rounded bg-zinc-800 px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-amber-300 group-hover:bg-amber-400 group-hover:text-zinc-950">
                    {isCut ? 'ПЕРЕРІЗАНО' : 'ПЕРЕРІЗАТИ'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-sm font-semibold text-amber-200">
            {challenge.hintText}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {challenge.labels.map((lbl, idx) => {
              const on = switches[idx];
              return (
                <button
                  key={lbl}
                  type="button"
                  disabled={Boolean(resolved)}
                  data-testid={`sapper-switch-${idx}`}
                  onClick={() => {
                    soundEngine.playClick();
                    setSwitches((prev) => {
                      const next = [...prev] as [boolean, boolean, boolean, boolean];
                      next[idx] = !next[idx];
                      return next;
                    });
                  }}
                  className={`flex flex-col items-center justify-between rounded-xl border-2 p-4 transition-all ${
                    on
                      ? 'border-emerald-400 bg-emerald-950/50 text-emerald-200'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-500'
                  }`}
                >
                  <span className="font-mono text-[11px] font-bold">{lbl}</span>
                  <span className="my-2 font-mono text-2xl font-extrabold">{on ? '1' : '0'}</span>
                  <span className="font-mono text-[10px] uppercase">{on ? 'УВІМК' : 'ВИМК'}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={Boolean(resolved)}
            onClick={handleSubmitSwitches}
            className="w-full rounded-xl bg-red-600 py-3 font-mono text-sm font-bold uppercase tracking-wider text-white hover:bg-red-500 disabled:opacity-50"
          >
            Знешкодити банк тумблерів
          </button>
        </div>
      )}

      {resolved && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold ${
            resolved.success
              ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
              : 'border-red-500/50 bg-red-950/60 text-red-200'
          }`}
        >
          {resolved.success ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )}
          {resolved.message}
        </div>
      )}
    </div>
  );
};
