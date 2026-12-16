import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Terminal } from 'lucide-react';
import {
  evaluateTerminalPuzzle,
  generateTerminalPuzzle,
  type TerminalNetworkState,
} from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import { mountTerminalLaptopScene, type TerminalLaptopHandle } from './three/TerminalLaptopScene';
import type { ModeActionResult } from './types';

const VERB_CHIPS: Array<'kill' | 'breach' | 'decrypt'> = ['kill', 'breach', 'decrypt'];

/** Cyber terminal: 3D opening laptop + real logical command deduction (no answer spoiler). */
export const TerminalHackAction: React.FC<{
  terminalState: TerminalNetworkState;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ terminalState, roundIndex, seed, onComplete }) => {
  const puzzle = useMemo(() => generateTerminalPuzzle(roundIndex, seed), [roundIndex, seed]);
  const [cmdInput, setCmdInput] = useState('');
  const [resolved, setResolved] = useState<{ success: boolean; log: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sceneHandleRef = useRef<TerminalLaptopHandle | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 220);
    return () => window.clearTimeout(t);
  }, [puzzle]);

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountTerminalLaptopScene(ctx, puzzle, {
        onClickScreen: () => inputRef.current?.focus(),
      });
      sceneHandleRef.current = handle;
      return () => {
        sceneHandleRef.current = null;
      };
    },
    [puzzle],
  );

  const updateInput = (next: string, pressedKey?: string) => {
    setCmdInput(next);
    sceneHandleRef.current?.updateScreen(next);
    if (pressedKey) {
      sceneHandleRef.current?.pulseKey(pressedKey);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (resolved) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      const lower = cmdInput.trimStart().toLowerCase();
      const match = VERB_CHIPS.find((v) => v.startsWith(lower) && lower.length > 0);
      const next = match ? `${match} ` : `${puzzle.verb} `;
      soundEngine.playClick();
      updateInput(next, 'Tab');
      return;
    }
    if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace') {
      sceneHandleRef.current?.pulseKey(e.key);
    }
  };

  const handleRunCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (resolved) return;
    sceneHandleRef.current?.pulseKey('Enter');
    const res = evaluateTerminalPuzzle(puzzle, cmdInput);
    if (res.success) soundEngine.playCorrect('terminal', 4);
    else soundEngine.playWrong('terminal');

    const verdict = { success: res.success, log: res.logLine };
    setResolved(verdict);
    sceneHandleRef.current?.setResultState(verdict);

    setTimeout(() => {
      onComplete({
        success: res.success,
        bonusPoints: res.bonusPoints,
        summaryText: res.logLine,
        progressDelta: res.success ? 1 : 0,
        terminalLogLine: res.logLine,
        terminalIntegrityDrop: res.integrityDrop,
      });
    }, 950);
  };

  return (
    <div
      data-testid="mode-action-terminal"
      className="mt-5 overflow-hidden rounded-xl border border-hair bg-sheet font-mono"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair bg-well px-4 py-2.5">
        <div className="ui-label flex items-center gap-2 text-ink-2">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-good" />
          3D-консоль зламу · Ціль: {puzzle.targetLayer}
        </div>
        <span className="text-[11px] font-semibold text-ink-2">
          ФАЄРВОЛ: <strong className="text-ink">{terminalState.firewallIntegrity}%</strong>
        </span>
      </div>

      <div className="space-y-4 p-3.5 sm:p-5">
        {/* Live 3D Laptop Viewport */}
        <ThreeStage
          heightClass="h-64 sm:h-80"
          ariaLabel="3D-ноутбук з інтерактивним терміналом"
          onReady={handleStageReady}
        />

        {/* Accessible mirror & task clue */}
        <div className="border-t border-hair pt-3 text-xs">
          <p className="font-sans text-sm font-semibold text-ink">{puzzle.clueText}</p>
          <div className="mt-2 overflow-x-auto rounded-lg border border-hair bg-well p-3 text-[11px] leading-relaxed text-ink-2">
            {puzzle.promptLines.map((line, i) => (
              <div key={i} className="whitespace-pre">
                {line}
              </div>
            ))}
          </div>
        </div>

        {/* Verb-only chips (never spoiling the argument!) + Live input */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ui-label mr-1">Команди (Tab):</span>
            {VERB_CHIPS.map((verb) => (
              <button
                key={verb}
                type="button"
                disabled={Boolean(resolved)}
                onClick={() => {
                  soundEngine.playClick();
                  updateInput(`${verb} `, verb);
                  inputRef.current?.focus();
                }}
                className="ui-choice !min-h-8 !px-2.5 !text-xs"
              >
                {verb}
              </button>
            ))}
            <button
              type="button"
              disabled={Boolean(resolved) || !cmdInput}
              onClick={() => updateInput('', 'Backspace')}
              className="ui-btn ui-btn-secondary !min-h-8 !px-2.5 font-sans !text-xs"
            >
              Очистити
            </button>
          </div>

          <form onSubmit={handleRunCommand} className="flex flex-wrap gap-2">
            <div className="flex min-w-[min(100%,14rem)] flex-1 items-center gap-2">
              <span className="text-sm font-bold text-good">$</span>
              <input
                ref={inputRef}
                type="text"
                value={cmdInput}
                disabled={Boolean(resolved)}
                onKeyDown={handleKeyDown}
                onChange={(e) => updateInput(e.target.value)}
                placeholder={puzzle.syntaxHint}
                aria-label="Команда термінала"
                autoComplete="off"
                spellCheck={false}
                className="ui-input min-w-0 flex-1 !text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={Boolean(resolved) || !cmdInput.trim()}
              className="ui-btn ui-btn-primary grow font-sans sm:grow-0"
            >
              <CornerDownLeft className="h-4 w-4" aria-hidden="true" />
              Виконати
            </button>
          </form>
        </div>

        {resolved && (
          <div
            role="status"
            className={`px-3.5 py-2.5 text-xs font-semibold ${
              resolved.success ? 'ui-notice border-good/50 text-good' : 'ui-alert text-bad'
            }`}
          >
            {resolved.log}
          </div>
        )}
      </div>
    </div>
  );
};
