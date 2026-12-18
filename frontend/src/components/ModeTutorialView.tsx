import { PlayArena } from './modes/PlayArena';
import { ModeIcon } from './ModeIcon';
import React, { useCallback, useState } from 'react';
import { Keyboard, Play, RotateCcw, Swords } from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP } from '../data/topics';
import {
  createBombHardware,
  createTerminalNetwork,
  type BombHardwareState,
  type TerminalNetworkState,
} from '../engine/modeActions';
import type { WorldMode } from '../types/curriculum';
import { ModeActionPanel, type ModeActionResult } from './ModeActionPanel';

interface ModeTutorialGuide {
  step1: string;
  step2: string;
  step3: string;
  controls: string;
  variants?: Array<{ label: string; roundIndex: number }>;
}

const MODE_TUTORIALS: Record<WorldMode, ModeTutorialGuide> = {
  classic: {
    step1: 'У грі з формулами правильна відповідь відкриває задачу з геометрії.',
    step2:
      'Поверніть фігуру, розгляньте розміри й обчисліть об’єм. Після вибору з’явиться формула.',
    step3:
      'У рейтинговій класиці відповідайте на запитання до завершення раунду. Важливі точність і швидкість.',
    controls: 'Варіанти 1–4 · Enter для наступної фігури',
  },
  terminal: {
    step1: 'У грі з формулами правильна відповідь відкриває завдання на ноутбуці.',
    step2:
      'Прочитайте умову й введіть відповідь. Можна натискати на клавіші 3D-моделі або друкувати у полі вводу.',
    step3: 'Оберіть рядок із відповіддю на екрані ноутбука або натисніть клавішу 1–4.',
    controls: 'Клавіатура · Enter для відповіді',
    variants: [
      { label: '1. Процеси (kill)', roundIndex: 0 },
      { label: '2. Порти (breach)', roundIndex: 1 },
      { label: '3. Пакет (decrypt)', roundIndex: 2 },
    ],
  },
  sapper: {
    step1: 'У грі з формулами правильна відповідь відкриває логічну головоломку.',
    step2: 'Виберіть один із двох варіантів і спробуйте розв’язати задачу за підказками на панелі.',
    step3:
      'Натисніть перемикач із номером відповіді або клавішу 1–4. Індикатори покажуть результат раунду.',
    controls: 'Натискайте на елементи в сцені або на кнопки',
    variants: [
      { label: '1. 3D-дроти', roundIndex: 0 },
      { label: '2. 3D-тумблери', roundIndex: 1 },
    ],
  },
  treasure: {
    step1:
      'У грі з формулами правильна відповідь відкриває залу скарбів. Таймер стартує за вашою командою.',
    step2:
      'Ловіть монети й самоцвіти, поки вони падають. Сміття зменшує кількість золота в скрині.',
    step3:
      'Виберіть кристал з номером відповіді або натисніть клавішу 1–4. За правильну відповідь кристал потрапить у скриню.',
    controls: 'Торкніться скарбу або виберіть гру кнопками',
  },
};

interface ModeTutorialViewProps {
  initialWorld: WorldMode;
  onClose: () => void;
  onPlay?: (world: WorldMode) => void;
  onGoToDuel: (world: WorldMode) => void;
}

/** Interactive 3D mode tutorial where players can read rules and immediately test all 4 modes live. */
export const ModeTutorialView: React.FC<ModeTutorialViewProps> = ({
  initialWorld,
  onClose,
  onGoToDuel,
  onPlay,
}) => {
  const [activeWorld, setActiveWorld] = useState<WorldMode>(initialWorld);
  const [seed, setSeed] = useState(101);
  const [roundIndex, setRoundIndex] = useState(0);
  const [attemptKey, setAttemptKey] = useState(0);
  const [score, setScore] = useState(0);

  const [bombState, setBombState] = useState<BombHardwareState>(() => createBombHardware(101, 5));
  const [terminalState, setTerminalState] = useState<TerminalNetworkState>(() =>
    createTerminalNetwork(),
  );

  const resetPlayground = useCallback(
    (nextWorld: WorldMode, nextRound: number, nextSeed: number) => {
      setActiveWorld(nextWorld);
      setRoundIndex(nextRound);
      setSeed(nextSeed);
      setAttemptKey((k) => k + 1);
      setScore(0);
      setBombState(createBombHardware(nextSeed, 5));
      setTerminalState(createTerminalNetwork());
    },
    [],
  );

  const handleSelectWorld = (world: WorldMode) => {
    resetPlayground(world, 0, seed + 17);
  };

  const handleSelectVariant = (nextRound: number) => {
    setRoundIndex(nextRound);
    setAttemptKey((k) => k + 1);
  };

  const handleNextVariant = () => {
    const nextSeed = seed + 37;
    const nextRound = roundIndex + 1;
    setSeed(nextSeed);
    setRoundIndex(nextRound);
    setAttemptKey((k) => k + 1);

    if (activeWorld === 'sapper') {
      setBombState(createBombHardware(nextSeed, 5));
    }
  };

  const handleReplay = () => {
    setAttemptKey((k) => k + 1);
  };

  const handleActionComplete = useCallback(
    (result: ModeActionResult) => {
      setScore((points) => points + result.bonusPoints);
      if (activeWorld === 'terminal' && result.terminalLogLine) {
        setTerminalState((prev) => ({
          ...prev,
          firewallIntegrity: Math.max(
            0,
            prev.firewallIntegrity - (result.terminalIntegrityDrop ?? 0),
          ),
          logs: [...prev.logs, result.terminalLogLine!],
        }));
      }
      if (activeWorld === 'sapper') {
        setBombState((prev) => ({
          ...prev,
          modulesDefused: prev.modulesDefused + (result.success ? 1 : 0),
          strikes: prev.strikes + (result.sapperStrike ? 1 : 0),
        }));
      }
    },
    [activeWorld],
  );

  const worldCfg = WORLD_MAP[activeWorld];
  const guide = MODE_TUTORIALS[activeWorld];

  return (
    <div className="arena-host" data-arena>
      <PlayArena
        key={attemptKey}
        mode={activeWorld}
        score={score}
        onExit={onClose}
        onResult={handleActionComplete}
        onNext={handleNextVariant}
        nextLabel={activeWorld === 'classic' ? 'Наступна фігура' : 'Наступна спроба'}
        menu={
          <>
            <nav aria-label="Перемикач режимів туторіалу" className="grid grid-cols-2 gap-2">
              {WORLD_CONFIGS.map((w) => (
                <button
                  type="button"
                  key={w.id}
                  data-testid={'tutorial-tab-' + w.id}
                  className="arena-btn"
                  aria-pressed={w.id === activeWorld}
                  onClick={() => handleSelectWorld(w.id)}
                >
                  <ModeIcon mode={w.id} />
                  {w.name}
                </button>
              ))}
            </nav>
            <section
              className="space-y-3 text-sm leading-relaxed text-slate-300"
              aria-label="Правила режиму"
            >
              <h2 className="ui-label">Крок 1 · Формула</h2>
              <p>{guide.step1}</p>
              <h2 className="ui-label">Крок 2 · Дія в 3D</h2>
              <p>{guide.step2}</p>
              <h2 className="ui-label">Крок 3 · У дуелі</h2>
              <p>{guide.step3}</p>
              <p className="flex items-center gap-2">
                <Keyboard size={16} />
                {guide.controls}
              </p>
            </section>
            <button
              type="button"
              onClick={() => onGoToDuel(activeWorld)}
              aria-label={'У дуель «' + worldCfg.name + '»'}
              className="arena-btn w-full"
            >
              <Swords size={16} />У дуель
            </button>
          </>
        }
        tools={
          <>
            {guide.variants?.map((v) => (
              <button
                key={v.label}
                type="button"
                className="arena-btn"
                aria-pressed={roundIndex % guide.variants!.length === v.roundIndex}
                aria-label={v.label}
                onClick={() => handleSelectVariant(v.roundIndex)}
              >
                {v.label.split(' (')[0].replace(/^\d+\. (3D-)?/, '')}
              </button>
            ))}
            <button
              className="arena-btn icon"
              type="button"
              onClick={handleReplay}
              aria-label="Скинути сцену"
              title="Скинути сцену"
            >
              <RotateCcw size={17} />
            </button>
          </>
        }
        footer={
          onPlay && (
            <button type="button" className="arena-btn main" onClick={() => onPlay(activeWorld)}>
              <Play size={15} fill="currentColor" />
              Грати з формулами
            </button>
          )
        }
      >
        <ModeActionPanel
          paused={false}
          world={activeWorld}
          roundIndex={roundIndex}
          seed={activeWorld === 'classic' ? 0 : seed}
          bombState={bombState}
          terminalState={terminalState}
        />
      </PlayArena>
    </div>
  );
};
