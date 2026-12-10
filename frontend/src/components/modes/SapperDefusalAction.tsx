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

const WIRE_WHOLE = ['M0 9 Q 65 3, 130 9 T 260 9'];
const WIRE_CUT = ['M0 9 Q 55 3, 112 10', 'M148 10 Q 205 15, 260 9'];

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
    <div data-testid="mode-action-sapper" className="ui-card mt-5 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <div className="ui-label flex items-center gap-2">
          <Scissors className="h-4 w-4 shrink-0 text-bad" />
          АКТИВНИЙ МОДУЛЬ БОМБИ · ВИКОНАЙТЕ ЗНЕШКОДЖЕННЯ
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono">
          <span className="ui-tag">
            СЕРІЙНИК: {bombState.serialNumber} ({bombState.lastDigitEven ? 'ПАРНА' : 'НЕПАРНА'})
          </span>
          <span className="ui-tag">ІНДИКАТОР: {bombState.indicator}</span>
        </div>
      </div>

      {challenge.kind === 'wires' ? (
        <div className="mt-4 space-y-4">
          <div className="ui-notice px-3 py-2.5 text-sm font-semibold">{challenge.ruleText}</div>

          <div className="space-y-2.5">
            {challenge.wires.map((wire, idx) => {
              const isCut = cutWireId === idx;
              return (
                <button
                  key={wire.id}
                  type="button"
                  disabled={Boolean(resolved)}
                  onClick={() => handleCutWire(idx)}
                  data-testid={`sapper-wire-${idx}`}
                  className={`ui-choice group w-full !justify-start !gap-2 !text-left sm:!gap-3 ${
                    isCut
                      ? resolved?.success
                        ? '!border-[3px] !border-good'
                        : '!border-[3px] !border-dashed !border-bad'
                      : 'enabled:hover:!border-ink'
                  }`}
                >
                  <span className="w-6 shrink-0 font-mono text-xs text-ink-2">#{idx + 1}</span>
                  <span className="w-16 shrink-0 text-xs sm:w-24">{wire.labelUk}</span>
                  <div className="relative min-w-0 flex-1">
                    <svg viewBox="0 0 260 18" className="h-4 w-full overflow-visible">
                      {(isCut ? WIRE_CUT : WIRE_WHOLE).map((d) => (
                        <g key={d} fill="none" strokeLinecap="round">
                          {/* An edge, so that white and yellow wires also show on paper. */}
                          <path d={d} stroke="var(--ui-line)" strokeWidth="9" />
                          <path d={d} stroke={wire.hex} strokeWidth="6" />
                        </g>
                      ))}
                    </svg>
                  </div>
                  <span className="ui-tag shrink-0 font-mono group-enabled:group-hover:bg-mark group-enabled:group-hover:text-on-mark">
                    {isCut ? 'ПЕРЕРІЗАНО' : 'ПЕРЕРІЗАТИ'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="ui-notice px-3 py-2.5 text-sm font-semibold">{challenge.hintText}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {challenge.labels.map((lbl, idx) => {
              const on = switches[idx];
              return (
                <button
                  key={lbl}
                  type="button"
                  disabled={Boolean(resolved)}
                  data-testid={`sapper-switch-${idx}`}
                  aria-pressed={on}
                  onClick={() => {
                    soundEngine.playClick();
                    setSwitches((prev) => {
                      const next = [...prev] as [boolean, boolean, boolean, boolean];
                      next[idx] = !next[idx];
                      return next;
                    });
                  }}
                  className="ui-choice !flex-col !p-3"
                >
                  <span className="font-mono text-[11px]">{lbl}</span>
                  <span className="my-1 font-mono text-2xl font-extrabold">{on ? '1' : '0'}</span>
                  <span className="font-mono text-[11px] uppercase">{on ? 'УВІМК' : 'ВИМК'}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={Boolean(resolved)}
            onClick={handleSubmitSwitches}
            className="ui-btn ui-btn-primary w-full"
          >
            Знешкодити банк тумблерів
          </button>
        </div>
      )}

      {resolved && (
        <div
          role="status"
          className={`mt-4 flex items-center gap-2 px-3 py-2.5 text-sm font-bold ${
            resolved.success ? 'ui-notice' : 'ui-alert'
          }`}
        >
          {resolved.success ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-good" />
          ) : (
            <AlertTriangle className="h-5 w-5 shrink-0 text-bad" />
          )}
          {resolved.message}
        </div>
      )}
    </div>
  );
};
