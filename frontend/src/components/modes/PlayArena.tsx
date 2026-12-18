import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, Clock3, Lightbulb, Trophy, X } from 'lucide-react';
import { WORLD_MAP } from '../../data/topics';
import type { WorldMode } from '../../types/curriculum';
import { ExpandStage } from './ExpandStage';
import type { ModeActionResult } from './types';
import { useGameHotkeys } from '../useGameHotkeys';
import { awardAction } from '../../engine/actionScore';

interface ArenaState {
  hinted: boolean;
  hintOpen: boolean;
  closeHint: () => void;
  finished: boolean;
  complete: (result: ModeActionResult) => void;
}

const ArenaContext = createContext<ArenaState | null>(null);
export function useArena() {
  return useContext(ArenaContext);
}

export function HintPanel({ children }: { children: ReactNode }) {
  const arena = useArena();
  if (!arena?.hintOpen) return null;
  return (
    <aside className="arena-tip" aria-label="Підказка">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-bold text-amber-300">
          <Lightbulb size={17} />
          Підказка
        </span>
        <button
          className="arena-btn icon"
          type="button"
          aria-label="Закрити підказку"
          onClick={arena.closeHint}
        >
          <X size={17} />
        </button>
      </div>
      {children}
    </aside>
  );
}

function Stopwatch({ stopped }: { stopped: boolean }) {
  const [time, setTime] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (stopped) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) elapsed.current += now - last;
      last = now;
      setTime(Math.floor(elapsed.current / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [stopped]);
  return (
    <span className="arena-clock" role="timer">
      <Clock3 size={16} />
      {String(Math.floor(time / 60)).padStart(2, '0')}:{String(time % 60).padStart(2, '0')}
    </span>
  );
}

interface Props {
  mode: WorldMode;
  menu: ReactNode;
  question?: ReactNode;
  tools?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  score: number;
  nextLabel: string;
  onExit: () => void;
  onNext: () => void;
  onResult: (result: ModeActionResult) => void;
  allowSkip?: boolean;
  label?: string;
  paused?: boolean;
}

/** Site-sized scene. Browser fullscreen is optional, all controls stay within its subtree. */
export function PlayArena({
  mode,
  menu,
  tools,
  footer,
  question,
  children,
  score,
  nextLabel,
  onExit,
  onNext,
  onResult,
  allowSkip,
  label,
  paused = false,
}: Props) {
  const [hinted, setHinted] = useState(false);
  const [hintOpen, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<ModeActionResult | null>(null);
  const finished = useRef(false);
  const used = useRef(false);
  const trigger = useRef<HTMLDetailsElement>(null);
  const asking = Boolean(question);
  useGameHotkeys((e) => {
    if (
      !outcome ||
      asking ||
      paused ||
      e.repeat ||
      e.key !== 'Enter' ||
      e.defaultPrevented ||
      trigger.current?.open
    )
      return;
    if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    onNext();
  });
  function complete(result: ModeActionResult) {
    if (finished.current) return;
    finished.current = true;
    const net = awardAction(result, used.current);
    setOutcome(net);
    setOpen(false);
    onResult(net);
  }
  function closeMenu() {
    if (trigger.current) trigger.current.open = false;
  }
  return (
    <ArenaContext.Provider
      value={{
        hinted,
        hintOpen,
        closeHint: () => setOpen(false),
        finished: Boolean(outcome),
        complete,
      }}
    >
      <main
        data-arena
        data-mode={mode}
        className="play-arena"
        hidden={paused}
        data-theme="dark"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            closeMenu();
            setOpen(false);
          }
        }}
        onPointerDown={(e) => {
          if (!trigger.current?.contains(e.target as Node)) closeMenu();
        }}
      >
        <div inert={asking} className="arena-scene">
          {children}
        </div>
        {asking && (
          <div className="arena-question">
            <div className="arena-paper">{question}</div>
          </div>
        )}
        <div className="arena-top">
          <button className="arena-btn icon" type="button" onClick={onExit} aria-label="Назад">
            <ArrowLeft size={19} />
          </button>
          <details ref={trigger} className="arena-menu">
            <summary className="arena-btn" aria-label="Меню режиму">
              <h1
                aria-label={
                  label ? WORLD_MAP[mode].name : 'Туторіал режимів: ' + WORLD_MAP[mode].name
                }
              >
                {WORLD_MAP[mode].name}
              </h1>
              <ChevronDown size={15} />
            </summary>
            <div
              className="arena-menu-body"
              onClick={(e) => {
                if ((e.target as Element).closest('button')) closeMenu();
              }}
            >
              {menu}
            </div>
          </details>
          {label && !asking && <span className="arena-tag">{label}</span>}
          <div className="arena-stats">
            <span aria-label={score + ' балів'}>
              <Trophy size={16} />
              {score}
            </span>
            {mode !== 'treasure' && !asking && <Stopwatch stopped={paused || Boolean(outcome)} />}
          </div>
          {!asking && (
            <button
              type="button"
              className="arena-btn hint"
              data-testid="use-hint"
              aria-label={hinted ? 'Підказка' : 'Підказка −1 бал'}
              aria-expanded={hintOpen}
              disabled={Boolean(outcome) || paused}
              onClick={() => {
                used.current = true;
                setHinted(true);
                setOpen(!hintOpen);
              }}
            >
              <Lightbulb size={18} />
              <span className="wide">Підказка</span>
              {!hinted && <b>−1</b>}
            </button>
          )}
          <ExpandStage />
        </div>
        {!asking && (
          <>
            <div className="arena-tools">{tools}</div>
            <div className="arena-actions">
              {outcome && (
                <span className="arena-earned" role="status">
                  +{outcome.bonusPoints}
                  {hinted && outcome.success ? ' · підказка −1' : ''}
                </span>
              )}
              {outcome || allowSkip ? (
                <button
                  type="button"
                  className={'arena-btn ' + (outcome ? 'main' : '')}
                  onClick={onNext}
                >
                  {outcome ? nextLabel : 'Пропустити дію'}
                  <ArrowRight size={16} />
                </button>
              ) : (
                footer
              )}
            </div>
          </>
        )}
      </main>
    </ArenaContext.Provider>
  );
}
