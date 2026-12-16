import React, { useCallback, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Scissors } from 'lucide-react';
import {
  evaluateSapperSwitches,
  evaluateSapperWireCut,
  generateSapperChallenge,
  SAPPER_MANUAL_RULES,
  type BombHardwareState,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import { mountSapperBombScene, type SapperBombHandle } from './three/SapperBombScene';
import type { ModeActionResult } from './types';

/** Sapper: 3D tactical bomb briefcase with manual wire deduction and binary voltage switches. */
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

  const resolvedRef = useRef(false);
  const sceneRef = useRef<SapperBombHandle | null>(null);

  const handleCutWire = useCallback(
    (wireIndex: number) => {
      if (resolvedRef.current || challenge.kind !== 'wires') return;
      resolvedRef.current = true;
      setCutWireId(wireIndex);
      const res = evaluateSapperWireCut(challenge, wireIndex);
      sceneRef.current?.markWireCut(wireIndex, res.success);

      if (res.success) soundEngine.playWireSnip();
      else soundEngine.playWrong('sapper');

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
      }, 900);
    },
    [challenge, onComplete],
  );

  const handleToggleSwitch = useCallback(
    (idx: number) => {
      if (resolvedRef.current || challenge.kind !== 'switches') return;
      soundEngine.playClick();
      setSwitches((prev) => {
        const next = [...prev] as [boolean, boolean, boolean, boolean];
        next[idx] = !next[idx];
        sceneRef.current?.setSwitches(next);
        return next;
      });
    },
    [challenge.kind],
  );

  const handleSubmitSwitches = () => {
    if (resolvedRef.current || challenge.kind !== 'switches') return;
    resolvedRef.current = true;
    const res = evaluateSapperSwitches(challenge, switches);
    sceneRef.current?.setOutcome(res.success);

    if (res.success) soundEngine.playWireSnip();
    else soundEngine.playWrong('sapper');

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
    }, 900);
  };

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountSapperBombScene(ctx, bombState, challenge, {
        onCutWire: handleCutWire,
        onToggleSwitch: handleToggleSwitch,
      });
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [bombState, challenge, handleCutWire, handleToggleSwitch],
  );

  const currentVoltage =
    challenge.kind === 'switches'
      ? challenge.weights.reduce((sum, w, idx) => sum + (switches[idx] ? w : 0), 0)
      : 0;

  return (
    <div
      data-testid="mode-action-sapper"
      className="mt-5 overflow-hidden rounded-xl border border-hair bg-sheet"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair bg-well px-4 py-2.5">
        <div className="ui-label flex items-center gap-2 text-ink-2">
          <Scissors className="h-3.5 w-3.5 shrink-0 text-bad" />
          3D-кейс сапера · Натискайте на бомбу або кнопки нижче
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-2">
          <span>
            СЕРІЙНИК: <strong className="text-ink">{bombState.serialNumber}</strong> (
            {bombState.lastDigitEven ? 'ПАРНА' : 'НЕПАРНА'})
          </span>
          <span className="text-ink-3">·</span>
          <span>
            ІНДИКАТОР: <strong className="text-ink">{bombState.indicator}</strong>
          </span>
        </div>
      </div>

      <div className="space-y-4 p-3.5 sm:p-5">
        {/* 3D Bomb Briefcase */}
        <ThreeStage
          heightClass="h-64 sm:h-76"
          ariaLabel="3D-кейс з бомбою: дроти та тумблери"
          onReady={handleStageReady}
        />

        {challenge.kind === 'wires' ? (
          <div className="space-y-3">
            <div className="border-t border-hair pt-3 text-xs leading-relaxed">
              <div className="ui-label flex items-center gap-1.5 text-mark">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Довідник сапера (визначте потрібний дріт за серійником)
              </div>
              <ul className="mt-1.5 space-y-1 text-ink-2">
                {SAPPER_MANUAL_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {challenge.wires.map((wire, idx) => {
                const isCut = cutWireId === idx;
                return (
                  <button
                    key={wire.id}
                    type="button"
                    disabled={Boolean(resolved)}
                    onClick={() => handleCutWire(idx)}
                    data-testid={`sapper-wire-${idx}`}
                    className={`ui-choice !min-h-10 !justify-between !px-3 ${
                      isCut
                        ? resolved?.success
                          ? '!border-good !bg-good/15 !text-ink'
                          : '!border-bad !bg-bad/15 !text-ink'
                        : ''
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: wire.hex }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold">{wire.labelUk}</span>
                    </span>
                    <span className="font-mono text-[11px] opacity-60">#{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3 border-t border-hair pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
              <span className="text-ink">{challenge.hintText}</span>
              <span className="font-mono text-xs font-semibold text-mark">
                ШИНА: {currentVoltage}V / {challenge.targetVoltage}V
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {challenge.labels.map((lbl, idx) => {
                const on = switches[idx];
                return (
                  <button
                    key={lbl}
                    type="button"
                    disabled={Boolean(resolved)}
                    data-testid={`sapper-switch-${idx}`}
                    aria-pressed={on}
                    onClick={() => handleToggleSwitch(idx)}
                    className="ui-choice !flex-col !p-3"
                  >
                    <span className="font-mono text-xs font-semibold opacity-75">{lbl}</span>
                    <span className="my-1 font-mono text-2xl font-bold">{on ? '1' : '0'}</span>
                    <span className="font-mono text-[10px] uppercase opacity-75">
                      {on ? 'УВІМК' : 'ВИМК'}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={Boolean(resolved)}
              onClick={handleSubmitSwitches}
              className="ui-btn ui-btn-gold w-full"
            >
              Знешкодити контур ({currentVoltage}V)
            </button>
          </div>
        )}

        {resolved && (
          <div
            role="status"
            className={`flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold ${
              resolved.success ? 'ui-notice border-good/50 text-good' : 'ui-alert text-bad'
            }`}
          >
            {resolved.success ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-good" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-bad" />
            )}
            {resolved.message}
          </div>
        )}
      </div>
    </div>
  );
};
