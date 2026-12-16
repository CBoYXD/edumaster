import React, { useCallback, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  Keyboard,
  RefreshCw,
  RotateCcw,
  Swords,
  XCircle,
  Zap,
} from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP } from '../data/topics';
import {
  createBombHardware,
  createInitialTower,
  createTerminalNetwork,
  type BombHardwareState,
  type TerminalNetworkState,
  type TowerFloor,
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
    step1: 'Швидкісний раунд як у Kahoot: на екрані одразу з’являється формула та 4 варіанти або складання.',
    step2:
      'У цьому режимі немає 3D-мініігор — ви змагаєтесь суто у швидкості та точності знання формул. Таймер залежить від обраної складності: Легка (20 с), Середня (15 с), Складна (10 с).',
    step3:
      'Чим швидше ви даєте правильну відповідь, тим більше балів отримуєте в раунді дуелі.',
    controls: 'Клавіші 1–4 або клік по варіанту (Enter для продовження)',
  },
  terminal: {
    step1: 'У дуелі або тренуванні правильна формула відкриває 3D-ноутбук із SSH-сесією.',
    step2:
      'Прочитайте вивід системи на екрані ноутбука: знайдіть перевантажений PID (`kill <PID>`), вразливий порт `[VULN]` (`breach <PORT>`) або обчисліть ключ (`decrypt <KEY>`). Натисніть `Tab` для швидкого автодоповнення команди.',
    step3:
      'Кожна успішна команда пробиває шар фаєрволу та приносить бонус у раунді дуелі.',
    controls: 'Клавіатура + Tab (автодоповнення) + Enter',
    variants: [
      { label: '1. Процеси (kill)', roundIndex: 0 },
      { label: '2. Порти (breach)', roundIndex: 1 },
      { label: '3. Пакет (decrypt)', roundIndex: 2 },
    ],
  },
  sapper: {
    step1: 'Кожна розв’язана формула відкриває 3D-кейс із модулем бомби.',
    step2:
      'У модулі дротів подивіться на серійний номер на 3D-корпусі (парна/непарна остання цифра) та кольори кабелів, звіртесь із 4 правилами довідника і клікніть по потрібному 3D-дроту. У модулі тумблерів зберіть цільову напругу через +8V, +4V, +2V, +1V.',
    step3:
      'Знешкоджені модулі додають бали й створюють тиск на суперника, а помилка додає страйк.',
    controls: 'Клік по 3D-дроту/тумблеру або кнопки під сценою',
    variants: [
      { label: '1. 3D-дроти', roundIndex: 0 },
      { label: '2. 3D-тумблери', roundIndex: 1 },
    ],
  },
  treasure: {
    step1: 'Правильна формула запускає ваш 3D-гак у залі скарбів.',
    step2:
      'Дочекайтеся, поки магнітний гак наведеться на ціль, і натисніть `Space` або клікніть по сцені. Важкі корони й скрині тягнуться повільніше; фіолетова призма `×2` подвоює наступний улов, а червоних бочок треба уникати!',
    step3:
      'У дуелі 3 точні запуски гака перетворюють ваші знання формул на максимальний приріст банку.',
    controls: 'Space / Enter / клік по 3D-сцені',
  },
  tower: {
    step1: 'Кожна правильна формула дає новий будівельний блок на 3D-крані.',
    step2:
      'Натисніть `Space` або клікніть по 3D-сцені, коли рухомий блок опиниться рівно над верхівкою вежі. Виступні краї фізично сколюються, а точне суміщення дає золоту хвилю та максимум балів.',
    step3:
      'Чим вища й рівніша ваша 3D-вежа порівняно з баштою суперника, тим більше переваги в рахунку.',
    controls: 'Space / Enter / клік по 3D-сцені',
  },
  bureau: {
    step1: 'Відповідь на формулу відкриває новий криміналістичний доказ на столі детектива.',
    step2:
      'Прочитайте умову експертизи, перевірте розрахунки в трьох картках свідків і клікніть по тій картці на 3D-дошці (або нижче), чиє алібі суперечить математиці чи фізиці.',
    step3:
      'Безпомилковий ланцюжок червоних ниток приносить чисті бали за логіку в дуелі.',
    controls: 'Клік по 3D-картці на дошці або по картці алібі нижче',
  },
  alchemist: {
    step1: 'Підтверджена формула відкриває 3D-реактор з трьома колбами реактивів.',
    step2:
      'Подивіться, як кожна колба змінює температуру (`°`) і тиск (`атм`), і клікайте по 3D-колбах (або кнопках), щоб за 2–4 вливання загнати ОБИДВА індикатори в зелену зону, після чого натисніть «Кристалізувати еліксир».',
    step3:
      'Ідеальний подвійний баланс в обох шкалах приносить максимальний бонус алхіміка.',
    controls: 'Клік по 3D-колбі + кнопка «Кристалізувати еліксир»',
  },
};

interface ModeTutorialViewProps {
  initialWorld: WorldMode;
  onClose: () => void;
  onPracticeWithMode: (world: WorldMode) => void;
  onGoToDuel: (world: WorldMode) => void;
}

/** Interactive 3D mode tutorial where players can read rules and immediately test all 6 3D mechanics live. */
export const ModeTutorialView: React.FC<ModeTutorialViewProps> = ({
  initialWorld,
  onClose,
  onPracticeWithMode,
  onGoToDuel,
}) => {
  const [activeWorld, setActiveWorld] = useState<WorldMode>(initialWorld);
  const [seed, setSeed] = useState(101);
  const [roundIndex, setRoundIndex] = useState(0);
  const [attemptKey, setAttemptKey] = useState(0);
  const [lastResult, setLastResult] = useState<ModeActionResult | null>(null);

  const [bombState, setBombState] = useState<BombHardwareState>(() => createBombHardware(101, 5));
  const [terminalState, setTerminalState] = useState<TerminalNetworkState>(() =>
    createTerminalNetwork(),
  );
  const [towerFloors, setTowerFloors] = useState<TowerFloor[]>(() => createInitialTower());

  const resetPlayground = useCallback(
    (nextWorld: WorldMode, nextRound: number, nextSeed: number) => {
      setActiveWorld(nextWorld);
      setRoundIndex(nextRound);
      setSeed(nextSeed);
      setAttemptKey((k) => k + 1);
      setLastResult(null);
      setBombState(createBombHardware(nextSeed, 5));
      setTerminalState(createTerminalNetwork());
      setTowerFloors(createInitialTower());
    },
    [],
  );

  const handleSelectWorld = (world: WorldMode) => {
    resetPlayground(world, 0, seed + 17);
  };

  const handleSelectVariant = (nextRound: number) => {
    setRoundIndex(nextRound);
    setAttemptKey((k) => k + 1);
    setLastResult(null);
  };

  const handleNextVariant = () => {
    const nextSeed = seed + 37;
    const nextRound = roundIndex + 1;
    setSeed(nextSeed);
    setRoundIndex(nextRound);
    setAttemptKey((k) => k + 1);
    setLastResult(null);
    if (activeWorld === 'sapper') {
      setBombState(createBombHardware(nextSeed, 5));
    }
  };

  const handleReplay = () => {
    setAttemptKey((k) => k + 1);
    setLastResult(null);
  };

  const handleActionComplete = useCallback(
    (result: ModeActionResult) => {
      setLastResult(result);
      if (activeWorld === 'tower' && result.newTowerFloor) {
        setTowerFloors((prev) => [...prev, result.newTowerFloor!]);
      }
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
    <main className="ui-sheet space-y-5">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-hair pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-secondary shrink-0 !px-3"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Назад
          </button>
          <div>
            <span className="ui-label flex items-center gap-1.5 !text-accent">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              Жива 3D-пісочниця режимів
            </span>
            <h1 className="ui-title mt-0.5 text-2xl sm:text-3xl">
              Туторіал режимів: {worldCfg.name}
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              Протестуйте кожну 3D-механіку прямо тут без таймера і рейтингу, щоб упевнено грати в
              дуелях.
            </p>
          </div>
        </div>
      </header>

      {/* 6 Mode Switcher */}
      <nav aria-label="Перемикач режимів туторіалу" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {WORLD_CONFIGS.map((w) => {
          const active = w.id === activeWorld;
          return (
            <button
              key={w.id}
              type="button"
              data-testid={`tutorial-tab-${w.id}`}
              aria-pressed={active}
              onClick={() => handleSelectWorld(w.id)}
              className="ui-choice !justify-start !gap-2 !px-3"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: w.accentHex }}
                aria-hidden="true"
              />
              <span className="truncate">{w.name}</span>
            </button>
          );
        })}
      </nav>

      {/* 3-Step Guide Card */}
      <section
        aria-label="Правила режиму"
        style={{ borderTopColor: worldCfg.accentHex, borderTopWidth: '3px' }}
        className="ui-panel p-4 sm:p-5"
      >
        <div className="grid gap-3 md:grid-cols-3">
          <div className="ui-notice p-3">
            <div className="ui-label !text-[11px] !text-accent">Крок 1 · Формула</div>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">{guide.step1}</p>
          </div>
          <div className="ui-notice p-3">
            <div className="ui-label !text-[11px] !text-mark">Крок 2 · Дія в 3D</div>
            <p className="mt-1 text-xs leading-relaxed text-ink">{guide.step2}</p>
          </div>
          <div className="ui-notice p-3">
            <div className="ui-label !text-[11px] !text-good">Крок 3 · У дуелі</div>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">{guide.step3}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Keyboard className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Керування: <strong className="text-ink">{guide.controls}</strong>
          </span>
          <span className="font-mono text-ink-2">{worldCfg.subtitle}</span>
        </div>
      </section>

      {/* Interactive 3D Practice Controls + Live ModeActionPanel */}
      <section aria-label="Інтерактивний стенд режиму" className="space-y-3">
        {activeWorld === 'classic' ? (
          <div
            data-testid="mode-action-classic"
            className="ui-card space-y-3 p-5 text-center sm:p-7"
          >
            <Zap className="mx-auto h-9 w-9 text-sky-400" aria-hidden="true" />
            <h2 className="ui-heading text-xl">Класичний режим без 3D-сцен</h2>
            <p className="mx-auto max-w-[54ch] text-sm text-ink-2">
              У режимі «Класика» формули однакові для всіх, але вирішує лише час таймера:
            </p>
            <div className="mx-auto grid max-w-lg grid-cols-3 gap-2 font-mono text-xs">
              <div className="ui-notice p-2.5">
                <div className="font-bold text-good">Легка</div>
                <div className="mt-0.5 text-ink-2">20 с · 80% ELO</div>
              </div>
              <div className="ui-notice p-2.5">
                <div className="font-bold text-accent">Середня</div>
                <div className="mt-0.5 text-ink-2">15 с · 100% ELO</div>
              </div>
              <div className="ui-notice p-2.5">
                <div className="font-bold text-mark">Складна</div>
                <div className="mt-0.5 text-ink-2">10 с · 115% ELO</div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {guide.variants ? (
                  guide.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      aria-pressed={roundIndex % guide.variants!.length === v.roundIndex}
                      onClick={() => handleSelectVariant(v.roundIndex)}
                      className="ui-choice !min-h-9 !px-3 !text-xs"
                    >
                      {v.label}
                    </button>
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={handleNextVariant}
                    className="ui-btn ui-btn-secondary !min-h-9 !px-3 !text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Новий варіант
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleReplay}
                className="ui-btn ui-btn-secondary !min-h-9 !px-3 !text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Скинути сцену
              </button>
            </div>

            {lastResult && (
              <div
                role="status"
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm font-bold ${
                  lastResult.success ? 'ui-notice border-good text-good' : 'ui-alert text-bad'
                }`}
              >
                <span className="flex items-center gap-2">
                  {lastResult.success ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  {lastResult.summaryText}
                </span>
                <button
                  type="button"
                  onClick={handleNextVariant}
                  className="ui-btn ui-btn-primary !min-h-9 !px-3 !text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Наступна спроба
                </button>
              </div>
            )}

            <ModeActionPanel
              key={`tut-${activeWorld}-${roundIndex}-${seed}-${attemptKey}`}
              paused={false}
              world={activeWorld}
              roundIndex={roundIndex}
              seed={seed}
              bombState={bombState}
              terminalState={terminalState}
              towerFloors={towerFloors}
              onComplete={handleActionComplete}
            />
          </>
        )}
      </section>

      {/* Bottom CTAs */}
      <footer className="flex flex-col gap-3 border-t border-hair pt-4 sm:flex-row">
        <button
          type="button"
          onClick={() => onPracticeWithMode(activeWorld)}
          className="ui-btn ui-btn-primary flex-1"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Потренувати формули + «{worldCfg.name}»
        </button>
        <button
          type="button"
          onClick={() => onGoToDuel(activeWorld)}
          className="ui-btn ui-btn-gold flex-1"
        >
          <Swords className="h-4 w-4" aria-hidden="true" />
          У дуель «{worldCfg.name}» →
        </button>
      </footer>
    </main>
  );
};
