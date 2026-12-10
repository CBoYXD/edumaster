import React, { useState } from 'react';
import { ArrowRight, Check, Users } from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP, TOPICS } from '../data/topics';
import { ALL_FORMULAS, getFormulasByTopics } from '../data/formulas';
import type { SessionType, SrsMap, WorldMode } from '../types/curriculum';
import { getOverallMastery, getTopicMastery } from '../engine/srs';
import { MasteryMeter } from './MasteryMeter';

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

const SESSION_MODES: Array<{ id: SessionType; label: string; desc: string }> = [
  {
    id: 'timed',
    label: 'Забіг на час',
    desc: '10 завдань із реальною дією режиму після кожної відповіді + фаза Боса',
  },
  {
    id: 'training',
    label: 'Тренування SRS',
    desc: 'Повторення слабких формул та інтерактивні дії без обмеження часу',
  },
  {
    id: 'survival',
    label: 'Виживання',
    desc: 'Нескінченний потік формул і міні-ігор до 3 помилок',
  },
];

// Above this many chosen topics the per-topic table would push the start button off screen.
const MAX_TABLE_TOPICS = 5;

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
  const activeWorld = WORLD_MAP[selectedWorld];

  const isFullCourse = selectedTopicIds.length === 0 || selectedTopicIds.length === TOPICS.length;
  const activeFormulas = getFormulasByTopics(selectedTopicIds);
  const activeStats = getOverallMastery(activeFormulas, srs);
  const dueCount = activeStats.dueCount + (activeFormulas.length - activeStats.studiedCount);
  const chosenTopics = TOPICS.filter((t) => selectedTopicIds.includes(t.id));
  const showTopicTable = !isFullCourse && chosenTopics.length <= MAX_TABLE_TOPICS;

  return (
    <main className="ui-sheet">
      {/* On phones the two columns dissolve so the start button comes before the long texts. */}
      <div className="flex flex-col md:grid md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] md:gap-x-10">
        <div className="contents md:block md:min-w-0">
          <div className="flex items-end justify-between gap-3 border-b-[3px] border-double border-ink pb-3">
            <div className="min-w-0">
              <p className="ui-label !text-accent">Активний режим · {activeWorld.subtitle}</p>
              <h1 className="ui-title mt-1 text-4xl sm:text-5xl xl:text-7xl">{activeWorld.name}</h1>
            </div>
            <img
              src={activeWorld.image}
              alt={`Режим ${activeWorld.name}`}
              className="h-20 w-20 shrink-0 rotate-2 border-2 border-ink object-cover sm:h-24 sm:w-24 xl:h-32 xl:w-40"
            />
          </div>

          <div className="order-2 mt-5 md:mt-3">
            <p className="max-w-[56ch] text-[15px] leading-relaxed">{activeWorld.tagline}</p>
            <p className="mt-1 text-sm text-ink-2">
              Додаткова механіка: {activeWorld.mechanicSecondary}
            </p>
          </div>

          <section aria-labelledby="hub-scope" className="contents md:block md:mt-5">
            <h2 id="hub-scope" className="ui-heading mt-3 text-lg md:mt-0">
              {isFullCourse
                ? `Загальний мікс курсу: усі ${TOPICS.length} тем (${ALL_FORMULAS.length} формул)`
                : `Обрано тем: ${selectedTopicIds.length} (${activeFormulas.length} формул)`}
            </h2>

            <div className="order-2 md:order-none">
            {showTopicTable ? (
              <table className="mt-2 w-full border-2 border-ink bg-sheet text-left text-[13px] leading-tight md:text-sm">
                <thead className="ui-label border-b-2 border-ink">
                  <tr>
                    <th scope="col" className="px-2.5 py-1 md:py-1.5">
                      Тема
                    </th>
                    <th scope="col" className="px-1 py-1 text-right md:py-1.5">
                      Формул
                    </th>
                    <th scope="col" className="px-2.5 py-1 md:py-1.5">
                      Опановано
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {chosenTopics.map((topic) => (
                    <tr key={topic.id} className="border-b border-line">
                      <th scope="row" className="px-2.5 py-1 font-bold md:py-2">
                        {topic.title}
                      </th>
                      <td className="px-1 py-1 text-right font-mono md:py-2">
                        {getFormulasByTopics([topic.id]).length}
                      </td>
                      <td className="px-2.5 py-1 md:py-2">
                        <MasteryMeter percent={getTopicMastery(topic.id, ALL_FORMULAS, srs)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-ink font-extrabold">
                  <tr>
                    <th scope="row" colSpan={2} className="px-2.5 py-1 md:py-2">
                      Разом
                    </th>
                    <td className="px-2.5 py-1 md:py-2">
                      <MasteryMeter percent={activeStats.percent} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <div className="mt-2 flex items-center gap-3 text-sm font-bold">
                <span>Опановано</span>
                <MasteryMeter percent={activeStats.percent} className="flex-1" />
              </div>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-x-5 md:mt-2">
              <p className="w-full font-extrabold text-bad">До повторення: {dueCount}</p>
              {!isFullCourse && (
                <button type="button" onClick={onResetToFullCourse} className="ui-link">
                  Скинути на повний курс
                </button>
              )}
              <button type="button" onClick={onOpenCurriculum} className="ui-link">
                Налаштувати теми →
              </button>
            </div>
            </div>
          </section>
        </div>

        <div className="contents md:block md:min-w-0 md:border-l-2 md:border-dashed md:border-hair md:pl-8">
          <div className="order-1 mt-3 md:mt-0">
            <p className="ui-label mb-1.5">Офлайн-сесія (єдиний офлайн-рейтинг)</p>
            <div
              role="radiogroup"
              aria-label="Вибір режиму гри"
              className="border-t border-line bg-sheet"
            >
              {SESSION_MODES.map(({ id, label, desc }) => {
                const active = sessionType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSessionType(id)}
                    className="flex w-full cursor-pointer items-start gap-3 border-b border-line px-2 py-1.5 text-left hover:bg-sheet-2 md:py-2"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center border-2 border-ink"
                    >
                      {active && <Check className="h-5 w-5 text-accent" strokeWidth={4} />}
                    </span>
                    <span>
                      <span className={`text-[15px] font-extrabold ${active ? 'ui-mark' : ''}`}>
                        {label}
                      </span>
                      <span className="block text-xs leading-snug text-ink-2 md:mt-0.5 md:text-[13px]">
                        {desc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-col gap-3 md:mt-4">
              <button
                type="button"
                data-start="true"
                onClick={() => onStartSession(selectedWorld, sessionType)}
                className="ui-btn ui-btn-primary min-h-14 w-full !text-base"
              >
                Грати у «{activeWorld.name}»
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" onClick={onOpenTeamLobby} className="ui-btn ui-btn-secondary">
                <Users className="h-4 w-4" aria-hidden="true" />
                Командна гра
              </button>
            </div>
          </div>

          <section aria-labelledby="hub-modes" className="order-3 mt-7">
            <h2 id="hub-modes" className="ui-heading text-xl">
              6 інтерактивних режимів гри
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              У кожному режимі правильна відповідь відкриває реальну дію: знешкодження бомби, злам
              консолі, збір скарбів або будівництво вежі.
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-1 xl:grid-cols-1">
              {WORLD_CONFIGS.map((world) => {
                const isSelected = world.id === selectedWorld;
                return (
                  <li key={world.id}>
                    <button
                      type="button"
                      data-testid={`world-card-${world.id}`}
                      aria-pressed={isSelected}
                      onClick={() => onSelectWorld(world.id)}
                      className={`flex h-full min-h-11 w-full cursor-pointer flex-col items-start justify-center gap-x-2 border-b border-line px-1.5 py-1.5 text-left xl:flex-row xl:items-baseline xl:justify-start ${
                        isSelected ? 'bg-mark text-on-mark' : 'hover:bg-sheet-2'
                      }`}
                    >
                      <span className="ui-heading flex items-center gap-1 text-[17px] xl:whitespace-nowrap">
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0" strokeWidth={4} aria-hidden="true" />
                        )}
                        {world.name}
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden min-w-3 flex-1 border-b-2 border-dotted border-line xl:block"
                      />
                      <span className="text-[13px] leading-snug xl:text-right">
                        {world.mechanicPrimary}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!isFullCourse && (
              <p className="mt-3 font-mono text-xs text-ink-2">
                {ALL_FORMULAS.length} формул у базі · Опанування курсу: {overallMastery}%
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
