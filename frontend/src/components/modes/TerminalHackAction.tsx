import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Terminal } from 'lucide-react';
import {
  evaluateTerminalCommand,
  generateTerminalChallenge,
  type TerminalNetworkState,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeActionResult } from './types';

// Cyber terminal: real command injection & hex breach matrix
export const TerminalHackAction: React.FC<{
  terminalState: TerminalNetworkState;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ terminalState, roundIndex, seed, onComplete }) => {
  const challenge = useMemo(() => generateTerminalChallenge(roundIndex, seed), [roundIndex, seed]);
  const [cmdInput, setCmdInput] = useState('');
  const [resolved, setResolved] = useState<{ success: boolean; log: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (challenge.kind === 'command') {
      inputRef.current?.focus();
    }
  }, [challenge.kind]);

  const finishTerminal = (
    success: boolean,
    bonusPoints: number,
    integrityDrop: number,
    logLine: string,
  ) => {
    if (success) soundEngine.playCorrect('terminal', 4);
    else soundEngine.playWrong('terminal');
    setResolved({ success, log: logLine });
    setTimeout(() => {
      onComplete({
        success,
        bonusPoints,
        summaryText: logLine,
        progressDelta: success ? 1 : 0,
        terminalLogLine: logLine,
        terminalIntegrityDrop: integrityDrop,
      });
    }, 850);
  };

  const handleRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (resolved || challenge.kind !== 'command') return;
    const res = evaluateTerminalCommand(challenge, cmdInput);
    finishTerminal(res.success, res.bonusPoints, res.integrityDrop, res.logLine);
  };

  const handleHexClick = (idx: number) => {
    if (resolved || challenge.kind !== 'hex_grid') return;
    const ok = idx === challenge.targetIndex;
    const log = ok
      ? `[OK] Вразливість 0x${challenge.targetHex} у ${challenge.targetLayer} пробита! (+160 очок)`
      : `[ERR] Хибний байт 0x${challenge.cells[idx]} — фаєрвол заблокував спробу.`;
    finishTerminal(ok, ok ? 160 : 0, ok ? 25 : 0, log);
  };

  return (
    <div
      data-testid="mode-action-terminal"
      className="mt-5 rounded-2xl border-2 border-emerald-500/60 bg-[#050A07] p-5 font-mono text-emerald-100 shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/25 pb-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase text-emerald-400">
          <Terminal className="h-4 w-4" />
          ROOT-ДОСТУП ОТРИМАНО · ЦІЛЬ: {challenge.targetLayer}
        </div>
        <span className="text-xs text-emerald-300">
          ЦІЛІСНІСТЬ ФАЄРВОЛУ: {terminalState.firewallIntegrity}%
        </span>
      </div>

      {/* Live console log history */}
      <div className="mt-3 max-h-24 overflow-y-auto rounded-lg border border-emerald-500/20 bg-black/70 p-2.5 text-[11px] leading-relaxed text-emerald-300/85">
        {terminalState.logs.slice(-3).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
        {resolved && (
          <div
            className={resolved.success ? 'text-emerald-300 font-bold' : 'text-red-400 font-bold'}
          >
            {resolved.log}
          </div>
        )}
      </div>

      <p className="mt-3 text-sm font-sans font-semibold text-emerald-100">
        {challenge.description}
      </p>

      {challenge.kind === 'command' ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {challenge.quickTokens.map((tok, i) => (
              <button
                key={`${tok}-${i}`}
                type="button"
                disabled={Boolean(resolved)}
                onClick={() => {
                  soundEngine.playClick();
                  setCmdInput((prev) => (prev ? `${prev} ${tok}` : tok));
                }}
                className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:border-emerald-400 hover:bg-emerald-900/60"
              >
                + {tok}
              </button>
            ))}
            <button
              type="button"
              disabled={Boolean(resolved) || !cmdInput}
              onClick={() => setCmdInput('')}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:text-white disabled:opacity-40"
            >
              Очистити
            </button>
          </div>

          <form onSubmit={handleRunCommand} className="flex gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-emerald-500/40 bg-black px-3.5 py-2.5">
              <span className="text-xs font-bold text-emerald-500">$</span>
              <input
                ref={inputRef}
                type="text"
                value={cmdInput}
                disabled={Boolean(resolved)}
                onChange={(e) => setCmdInput(e.target.value)}
                placeholder={challenge.requiredCommand}
                aria-label="Команда термінала"
                className="w-full bg-transparent text-sm text-emerald-100 placeholder:text-emerald-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={Boolean(resolved) || !cmdInput.trim()}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold uppercase text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              Виконати
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {challenge.cells.map((hex, idx) => (
            <button
              key={`${hex}-${idx}`}
              type="button"
              disabled={Boolean(resolved)}
              data-testid={`terminal-hex-${hex}`}
              onClick={() => handleHexClick(idx)}
              className="rounded-xl border border-emerald-500/35 bg-emerald-950/40 py-3.5 text-center text-base font-bold text-emerald-200 transition-all hover:border-emerald-300 hover:bg-emerald-500 hover:text-stone-950"
            >
              0x{hex}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
