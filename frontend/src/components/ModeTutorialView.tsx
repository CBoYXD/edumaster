import React, { useCallback, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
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
    step1: 'Правильна формула запускає дощ падаючих скарбів у 3D-залі (як у Kahoot! Treasure Trove).',
    step2:
      'Поки триває таймер, швидко клікайте по падаючих золотих монетах, смарагдах, сапфірах, коронах та золотих черепах (+60). Уникайте іржавих бляшанок, старих чобіт і каміння — сміття забирає −25 зі скрині!',
    step3:
      'У дуелі точні кліки швидко наповнюють вашу 3D-скриню та додають максимум очок.',
    controls: 'Клік / тап по падаючих 3D-скарбах',
  },
};

interface ModeTutorialViewProps {
  initialWorld: WorldMode;
  onClose: () => void;
  onGoToDuel: (world: WorldMode) => void;
}

/** Interactive 3D mode tutorial where players can read rules and immediately test all 4 modes live. */
export const ModeTutorialView: React.FC<ModeTutorialViewProps> = ({
  initialWorld,
  onClose,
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

  const resetPlayground = useCallback(
    (nextWorld: WorldMode, nextRound: number, nextSeed: number) => {
      setActiveWorld(nextWorld);
      setRoundIndex(nextRound);
      setSeed(nextSeed);
      setAttemptKey((k) => k + 1);
      setLastResult(null);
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
    <main className="ui-sheet space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-hair pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onClose}
            className="ui-link mb-2 !min-h-7 !text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Назад
          </button>
          <div className="ui-label">Інтерактивний туторіал режимів</div>
          <h1 className="ui-title mt-1 text-2xl sm:text-3xl">
            Туторіал режимів: {worldCfg.name}
          </h1>
          <p className="mt-1.5 text-sm text-ink-2">
            Протестуйте кожну 3D-механіку прямо тут без таймера і рейтингу, щоб упевнено грати в
            дуелях.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onGoToDuel(activeWorld)}
          className="ui-btn ui-btn-gold shrink-0"
        >
          <Swords className="h-4 w-4" aria-hidden="true" />
          У дуель «{worldCfg.name}» →
        </button>
      </header>

      {/* Recessed 4 Mode Switcher */}
      <nav
        aria-label="Перемикач режимів туторіалу"
        className="ui-segment-track grid grid-cols-2 sm:grid-cols-4"
      >
        {WORLD_CONFIGS.map((w) => {
          const active = w.id === activeWorld;
          return (
            <button
              key={w.id}
              type="button"
              data-testid={`tutorial-tab-${w.id}`}
              aria-pressed={active}
              onClick={() => handleSelectWorld(w.id)}
              className="ui-choice !min-h-9 !gap-2 !px-3"
            >
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: w.accentHex }}
                aria-hidden="true"
              />
              <span className="truncate">{w.name}</span>
            </button>
          );
        })}
      </nav>

      {/* 3-Column Editorial Guide (1px vertical dividers, no stacked nested boxes) */}
      <section
        aria-label="Правила режиму"
        className="overflow-hidden rounded-xl border border-hair bg-sheet"
      >
        <div className="grid divide-y divide-hair md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-4">
            <div className="ui-label">Крок 1 · Формула</div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{guide.step1}</p>
          </div>
          <div className="p-4">
            <div className="ui-label text-mark">Крок 2 · Дія в 3D</div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink">{guide.step2}</p>
          </div>
          <div className="p-4">
            <div className="ui-label text-good">Крок 3 · У дуелі</div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{guide.step3}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair bg-well px-4 py-2.5 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Keyboard className="h-3.5 w-3.5 text-ink-3" aria-hidden="true" />
            Керування: <strong className="font-medium text-ink">{guide.controls}</strong>
          </span>
          <span className="font-mono text-ink-3">{worldCfg.subtitle}</span>
        </div>
      </section>

      {/* Interactive 3D Practice Controls + Live ModeActionPanel */}
      <section aria-label="Інтерактивний стенд режиму" className="space-y-3">
        {activeWorld === 'classic' ? (
          <div
            data-testid="mode-action-classic"
            className="rounded-xl border border-hair bg-sheet p-6 text-center sm:p-8"
          >
            <Zap className="mx-auto h-8 w-8 text-sky-400" aria-hidden="true" />
            <h2 className="ui-heading mt-3 text-xl">Класичний режим без 3D-сцен</h2>
            <p className="mx-auto mt-1.5 max-w-[52ch] text-sm text-ink-2">
              У режимі «Класика» формули однакові для всіх, але вирішує лише час таймера:
            </p>
            <div className="mx-auto mt-5 grid max-w-lg grid-cols-3 divide-x divide-hair overflow-hidden rounded-lg border border-hair bg-well font-mono text-xs">
              <div className="p-3">
                <div className="font-semibold text-good">Легка</div>
                <div className="mt-0.5 text-ink-2">20 с · 80% ELO</div>
              </div>
              <div className="p-3">
                <div className="font-semibold text-ink">Середня</div>
                <div className="mt-0.5 text-ink-2">15 с · 100% ELO</div>
              </div>
              <div className="p-3">
                <div className="font-semibold text-mark">Складна</div>
                <div className="mt-0.5 text-ink-2">10 с · 115% ELO</div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {guide.variants ? (
                  guide.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      aria-pressed={roundIndex % guide.variants!.length === v.roundIndex}
                      onClick={() => handleSelectVariant(v.roundIndex)}
                      className="ui-choice !min-h-8 !px-3 !text-xs"
                    >
                      {v.label}
                    </button>
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={handleNextVariant}
                    className="ui-btn ui-btn-secondary !min-h-8 !px-3 !text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Новий варіант
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleReplay}
                className="ui-btn ui-btn-secondary !min-h-8 !px-3 !text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Скинути сцену
              </button>
            </div>

            {lastResult && (
              <div
                role="status"
                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm font-semibold ${
                  lastResult.success ? 'ui-notice border-good/50 text-good' : 'ui-alert text-bad'
                }`}
              >
                <span className="flex items-center gap-2">
                  {lastResult.success ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {lastResult.summaryText}
                </span>
                <button
                  type="button"
                  onClick={handleNextVariant}
                  className="ui-btn ui-btn-primary !min-h-8 !px-3 !text-xs"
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
              onComplete={handleActionComplete}
            />
          </>
        )}
      </section>

      {/* Bottom CTAs */}
      <footer className="flex flex-col gap-3 border-t border-hair pt-4 sm:flex-row">
        <button type="button" onClick={onClose} className="ui-btn ui-btn-secondary flex-1">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Назад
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
