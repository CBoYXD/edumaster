import { HintPanel } from './PlayArena';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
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
  paused?: boolean;
  bombState: BombHardwareState;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused = false, bombState, roundIndex, seed, onComplete }) => {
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
      onComplete({
        success: res.success,
        bonusPoints: res.bonusPoints,
        summaryText: res.message,
        progressDelta: res.success ? 1 : 0,
        sapperStrike: res.strikeAdded,
        sapperTimeDeltaSec: res.timeDeltaSec,
      });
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
    onComplete({
      success: res.success,
      bonusPoints: res.bonusPoints,
      summaryText: res.message,
      progressDelta: res.success ? 1 : 0,
      sapperStrike: res.strikeAdded,
      sapperTimeDeltaSec: res.timeDeltaSec,
    });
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
      className="overflow-hidden rounded-xl border border-hair bg-sheet"
    >
      <div className="game-deck">
        {/* 3D Bomb Briefcase */}
        <ThreeStage
          paused={paused}
          heightClass="game-viewport"
          ariaLabel="3D-кейс з бомбою: дроти та тумблери"
          onReady={handleStageReady}
        />

        <HintPanel>
          {challenge.kind === 'wires'
            ? 'Серед варіантів можна відкинути №' +
              (((challenge.correctWireIndex + 1) % challenge.wires.length) + 1) +
              '.'
            : 'Кількість одиниць у двійковому записі — ' +
              challenge.targetBits.filter(Boolean).length +
              '.'}
        </HintPanel>
        <div className="game-console puzzle-controls">
          {challenge.kind === 'wires' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-sm">
                  {bombState.serialNumber} · {bombState.indicator}
                </span>
                <details className="puzzle-rules">
                  <summary className="arena-btn">
                    <BookOpen size={16} />
                    Правила
                  </summary>
                  <ul>
                    {SAPPER_MANUAL_RULES.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                </details>
              </div>
              <div className="option-row">
                {challenge.wires.map((wire, idx) => (
                  <button
                    key={wire.id}
                    type="button"
                    disabled={Boolean(resolved)}
                    onClick={() => handleCutWire(idx)}
                    data-testid={'sapper-wire-' + idx}
                    className="arena-btn"
                    aria-pressed={cutWireId === idx}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/20"
                      style={{ backgroundColor: wire.hex }}
                    />
                    {idx + 1} · {wire.labelUk}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm">
                  Сума · {currentVoltage} / {challenge.targetVoltage}
                </span>
                <button
                  type="button"
                  disabled={Boolean(resolved)}
                  onClick={handleSubmitSwitches}
                  className="arena-btn main"
                >
                  Перевірити
                </button>
              </div>
              <div className="option-row">
                {challenge.labels.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    disabled={Boolean(resolved)}
                    data-testid={'sapper-switch-' + i}
                    aria-pressed={switches[i]}
                    onClick={() => handleToggleSwitch(i)}
                    className="arena-btn"
                  >
                    {label} · {switches[i] ? 1 : 0}
                  </button>
                ))}
              </div>
            </>
          )}
          {resolved && (
            <p role="status" className={resolved.success ? 'text-emerald-300' : 'text-red-300'}>
              {resolved.message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
