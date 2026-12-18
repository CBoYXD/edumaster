import { HintPanel, useArena } from './PlayArena';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Keyboard, X } from 'lucide-react';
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
  paused?: boolean;
  terminalState: TerminalNetworkState;
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ paused = false, terminalState, roundIndex, seed, onComplete }) => {
  const arena = useArena();
  const [expanded, setExpanded] = useState(false);
  const [fallback, setFallback] = useState(false);
  const noGL = useCallback(() => setFallback(true), []);
  const panel = expanded || fallback;
  const puzzle = useMemo(() => generateTerminalPuzzle(roundIndex, seed), [roundIndex, seed]);
  const [cmdInput, setCmdInput] = useState('');
  const [resolved, setResolved] = useState<{ success: boolean; log: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sceneHandleRef = useRef<TerminalLaptopHandle | null>(null);

  useEffect(() => {
    if (paused || !window.matchMedia('(pointer:fine)').matches) return;
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 220);
    return () => window.clearTimeout(t);
  }, [paused]);

  const updateInput = useCallback((next: string, pressedKey?: string) => {
    setCmdInput(next);
    sceneHandleRef.current?.updateScreen(next);
    if (pressedKey) {
      sceneHandleRef.current?.pulseKey(pressedKey);
    }
  }, []);

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountTerminalLaptopScene(ctx, puzzle, {
        integrity: terminalState.firewallIntegrity,
        onClickScreen: () => inputRef.current?.focus({ preventScroll: true }),
        onKey: (key) => {
          const input = inputRef.current;
          if (!input || input.disabled) return;
          if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
          if (key === 'Enter') {
            if (input.value.trim()) input.form?.requestSubmit();
            return;
          }
          const value = input.value;
          updateInput(key === 'Backspace' ? value.slice(0, -1) : (value + key).slice(0, 42), key);
        },
      });
      sceneHandleRef.current = handle;
      return () => {
        sceneHandleRef.current = null;
      };
    },
    [puzzle, updateInput, terminalState.firewallIntegrity],
  );

  useEffect(() => {
    if (paused) return;
    const resumeTyping = (event: KeyboardEvent) => {
      if (
        resolved ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.key.length !== 1 ||
        event.key === ' ' ||
        event.target === inputRef.current
      )
        return;
      if (document.querySelector('dialog[open],.arena-menu[open]')) return;
      if (inputRef.current?.closest('[inert],[hidden]')) return;
      event.preventDefault();
      inputRef.current?.focus({ preventScroll: true });
      updateInput((cmdInput + event.key).slice(0, 42), event.key);
    };
    window.addEventListener('keydown', resumeTyping);
    return () => window.removeEventListener('keydown', resumeTyping);
  }, [paused, resolved, cmdInput, updateInput]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (resolved) return;
    if (e.key === 'Tab' && !e.shiftKey && cmdInput.trim() && !cmdInput.includes(' ')) {
      const lower = cmdInput.trimStart().toLowerCase();
      const match = VERB_CHIPS.find((v) => v.startsWith(lower) && lower.length > 0);
      if (!match) return;
      e.preventDefault();
      const next = match + ' ';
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

    onComplete({
      success: res.success,
      bonusPoints: res.bonusPoints,
      summaryText: res.logLine,
      progressDelta: res.success ? 1 : 0,
      terminalLogLine: res.logLine,
      terminalIntegrityDrop: res.integrityDrop,
    });
  };

  return (
    <div data-testid="mode-action-terminal" className="terminal-play">
      {!fallback && (
        <ThreeStage
          paused={paused}
          heightClass="game-viewport"
          ariaLabel="3D-ноутбук з інтерактивним терміналом"
          onReady={handleStageReady}
          onUnavailable={noGL}
        />
      )}
      <HintPanel>
        <p>
          У відповіді {puzzle.expectedArg.length} цифр.{' '}
          {puzzle.expectedArg.length > 1
            ? 'Перша цифра — ' + puzzle.expectedArg[0] + '.'
            : Number(puzzle.expectedArg) % 2
              ? 'Число непарне.'
              : 'Число парне.'}
        </p>
        <button
          type="button"
          className="arena-btn"
          onClick={() => {
            updateInput(puzzle.verb + ' ');
            inputRef.current?.focus({ preventScroll: true });
            arena?.closeHint();
          }}
        >
          Вставити назву дії
        </button>
      </HintPanel>
      {!fallback && (
        <button
          type="button"
          aria-label={panel ? 'Сховати текстову консоль' : 'Текстова консоль'}
          title="Текстова консоль"
          className="arena-btn icon console-toggle"
          onClick={() => {
            setExpanded(!panel);
            inputRef.current?.focus({ preventScroll: true });
          }}
        >
          {panel ? <X size={18} /> : <Keyboard size={18} />}
        </button>
      )}
      <form className={'text-console ' + (panel ? 'open' : '')} onSubmit={handleRunCommand}>
        <p id="terminal-goal" className="font-semibold">
          {puzzle.clueText}
        </p>
        <pre>{puzzle.promptLines.join('\n')}</pre>
        <div className="flex flex-wrap gap-2">
          {VERB_CHIPS.map((verb) => (
            <button
              key={verb}
              type="button"
              tabIndex={panel ? 0 : -1}
              className="arena-btn"
              disabled={Boolean(resolved)}
              onClick={() => {
                updateInput(verb + ' ');
                inputRef.current?.focus({ preventScroll: true });
              }}
            >
              {verb}
            </button>
          ))}
        </div>
        <div className="console-entry">
          <span>❯</span>
          <input
            ref={inputRef}
            type="text"
            value={cmdInput}
            disabled={Boolean(resolved)}
            aria-label="Команда термінала"
            aria-describedby="terminal-goal"
            maxLength={42}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onKeyDown={handleKeyDown}
            onChange={(e) => updateInput(e.target.value)}
            placeholder="Дія та число"
          />
          <button
            className="arena-btn icon"
            tabIndex={panel ? 0 : -1}
            disabled={Boolean(resolved) || !cmdInput.trim()}
            type="submit"
            aria-label="Виконати"
          >
            <CornerDownLeft size={19} />
          </button>
        </div>
        {resolved && (
          <p role="status" className={resolved.success ? 'text-emerald-300' : 'text-red-300'}>
            {resolved.log}
          </p>
        )}
      </form>
    </div>
  );
};
