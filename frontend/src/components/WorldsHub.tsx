import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP, TOPICS } from '../data/topics';
import { ALL_FORMULAS, getFormulasByTopics } from '../data/formulas';
import type { SessionType, SrsMap, WorldMode } from '../types/curriculum';
import { getOverallMastery } from '../engine/srs';
import { MasteryLine } from './MasteryMeter';
import { ModePlayPanel } from './ModePlayPanel';
import { WorldArt } from './worldArt';

interface WorldsHubProps {
  selectedWorld: WorldMode;
  onSelectWorld: (world: WorldMode) => void;
  selectedTopicIds: string[];
  onResetToFullCourse: () => void;
  onStartSession: (world: WorldMode, sessionType: SessionType) => void;
  onOpenCurriculum: () => void;
  onOpenTeamLobby: () => void;
  srs: SrsMap;
  overallMastery: number;
}

// Columns of twelve each card takes on a wide screen; every row adds up to twelve and follows the
// proportions of the pictures.
const CARD_SPAN: Record<WorldMode, number> = {
  sapper: 5,
  terminal: 4,
  treasure: 3,
  tower: 3,
  bureau: 4,
  alchemist: 5,
};

export const WorldsHub: React.FC<WorldsHubProps> = ({
  selectedWorld,
  onSelectWorld,
  selectedTopicIds,
  onResetToFullCourse,
  onStartSession,
  onOpenCurriculum,
  onOpenTeamLobby,
  srs,
  overallMastery,
}) => {
  const [sessionType, setSessionType] = useState<SessionType>('timed');
  const [panelOpen, setPanelOpen] = useState(false);
  const activeWorld = WORLD_MAP[selectedWorld];

  const isFullCourse = selectedTopicIds.length === 0 || selectedTopicIds.length === TOPICS.length;
  const activeFormulas = getFormulasByTopics(selectedTopicIds);
  const activeStats = getOverallMastery(activeFormulas, srs);
  const dueCount = activeStats.dueCount + (activeFormulas.length - activeStats.studiedCount);

  return (
    <main className="ui-sheet">
      <section
        aria-label="Курс"
        className="ui-card flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2"
      >
        <p className="basis-full text-[15px] font-extrabold leading-snug lg:basis-auto">
          {isFullCourse
            ? `Загальний мікс курсу: усі ${TOPICS.length} тем (${ALL_FORMULAS.length} формул)`
            : `Обрано тем: ${selectedTopicIds.length} (${activeFormulas.length} формул)`}
        </p>
        <MasteryLine percent={activeStats.percent} />
        <p className="font-mono text-xs text-ink-2">До повторення: {dueCount}</p>
        <div className="flex flex-wrap items-center gap-x-5 lg:ml-auto">
          {!isFullCourse && (
            <button type="button" onClick={onResetToFullCourse} className="ui-link text-accent">
              Скинути на повний курс
            </button>
          )}
          <button type="button" onClick={onOpenCurriculum} className="ui-link text-accent">
            Налаштувати теми →
          </button>
        </div>
        {!isFullCourse && (
          <p className="basis-full font-mono text-xs text-ink-2">
            {ALL_FORMULAS.length} формул у базі · Опанування курсу: {overallMastery}%
          </p>
        )}
      </section>

      <section aria-labelledby="hub-modes" className="mt-7">
        <h1 id="hub-modes" className="ui-heading text-[22px] !normal-case !tracking-normal">
          6 інтерактивних режимів гри
        </h1>
        <p className="mt-1 max-w-[72ch] text-sm text-ink-2">
          У кожному режимі правильна відповідь відкриває реальну дію: знешкодження бомби, злам
          консолі, збір скарбів або будівництво вежі.
        </p>
        <ul className="ui-mode-grid mt-4">
          {WORLD_CONFIGS.map((world) => {
            const isOpen = panelOpen && world.id === selectedWorld;
            return (
              <li
                key={world.id}
                style={{ '--c': world.accentHex, '--span': CARD_SPAN[world.id] } as React.CSSProperties}
              >
                <button
                  type="button"
                  data-testid={`world-card-${world.id}`}
                  aria-pressed={isOpen}
                  aria-haspopup="dialog"
                  onClick={() => {
                    onSelectWorld(world.id);
                    setPanelOpen(true);
                  }}
                  className="ui-mode-card"
                >
                  <span className="ui-mode-art">
                    <WorldArt world={world} />
                    <span className="ui-mode-check" aria-hidden="true">
                      <Check className="h-full w-full" strokeWidth={3.2} />
                    </span>
                  </span>
                  <span className="block px-3 pt-2.5 pb-3 sm:px-3.5 sm:pt-3 sm:pb-3.5">
                    <span className="ui-heading block text-base !tracking-[0.03em] sm:text-[17px]">
                      {world.name}
                    </span>
                    <span className="mt-1 block text-[13px] leading-snug text-ink-2">
                      {world.mechanicPrimary}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {panelOpen && (
        <ModePlayPanel
          world={activeWorld}
          sessionType={sessionType}
          onSessionTypeChange={setSessionType}
          onStart={() => onStartSession(selectedWorld, sessionType)}
          onOpenTeamLobby={onOpenTeamLobby}
          onClose={() => setPanelOpen(false)}
        />
      )}
    </main>
  );
};
