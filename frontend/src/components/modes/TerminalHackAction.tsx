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
    <div data-testid="mode-action-terminal" className="ui-card mt-5 p-3 font-mono sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <div className="ui-label flex items-center gap-2">
          <Terminal className="h-4 w-4 shrink-0 text-good" />
          ROOT-ДОСТУП ОТРИМАНО · ЦІЛЬ: {challenge.targetLayer}
        </div>
        <span className="text-xs font-bold">
          ЦІЛІСНІСТЬ ФАЄРВОЛУ: {terminalState.firewallIntegrity}%
        </span>
      </div>

      {/* Live console log history: three lines at most plus the verdict, so it never has to scroll. */}
      <div className="mt-3 break-words border border-hair bg-sheet-2 p-2.5 text-[11px] leading-relaxed text-ink-2">
        {terminalState.logs.slice(-3).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
        {resolved && (
          <div className={`font-bold ${resolved.success ? 'text-good' : 'text-bad'}`}>
            {resolved.log}
          </div>
        )}
      </div>

      {/* No ligatures: the font would join the two hyphens of a command into one dash. */}
      <p className="mt-3 font-sans text-sm font-semibold [font-variant-ligatures:none]">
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
                className="ui-choice enabled:hover:!border-ink"
              >
                + {tok}
              </button>
            ))}
            <button
              type="button"
              disabled={Boolean(resolved) || !cmdInput}
              onClick={() => setCmdInput('')}
              className="ui-btn ui-btn-secondary font-sans"
            >
              Очистити
            </button>
          </div>

          <form onSubmit={handleRunCommand} className="flex flex-wrap gap-2">
            {/* Wide enough for the longest command shown as the placeholder; the button wraps. */}
            <div className="flex min-w-[min(100%,14rem)] flex-1 items-center gap-2">
              <span className="text-sm font-bold text-ink-2">$</span>
              <input
                ref={inputRef}
                type="text"
                value={cmdInput}
                disabled={Boolean(resolved)}
                onChange={(e) => setCmdInput(e.target.value)}
                placeholder={challenge.requiredCommand}
                aria-label="Команда термінала"
                className="ui-input min-w-0 flex-1 !text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={Boolean(resolved) || !cmdInput.trim()}
              className="ui-btn ui-btn-primary grow font-sans sm:grow-0"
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
              className="ui-choice min-h-13 !text-base enabled:hover:!border-ink"
            >
              0x{hex}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
