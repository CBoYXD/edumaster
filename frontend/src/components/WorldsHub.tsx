import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Flame,
  GraduationCap,
  Layers,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { WORLD_CONFIGS, WORLD_MAP, TOPICS } from '../data/topics';
import { ALL_FORMULAS, getFormulasByTopics } from '../data/formulas';
import type { SessionType, SrsMap, WorldMode } from '../types/curriculum';
import { getOverallMastery } from '../engine/srs';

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

const SESSION_MODES: Array<{
  id: SessionType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'timed',
    label: 'Забіг на час',
    desc: '10 завдань із реальною дією режиму після кожної відповіді + фаза Боса',
    icon: Clock,
  },
  {
    id: 'training',
    label: 'Тренування SRS',
    desc: 'Повторення слабких формул та інтерактивні дії без обмеження часу',
    icon: GraduationCap,
  },
  {
    id: 'survival',
    label: 'Виживання',
    desc: 'Нескінченний потік формул і міні-ігор до 3 помилок',
    icon: ShieldAlert,
  },
];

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

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Featured Active World Hero Stage */}
      <section className="relative overflow-hidden rounded-2xl border border-stone-800 bg-stone-950 text-stone-50 shadow-xl">
        <div className="absolute inset-0">
          <img
            src={activeWorld.image}
            alt={`Режим ${activeWorld.name}`}
            className="h-full w-full object-cover object-center opacity-70 transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-stone-950/95 via-stone-950/75 to-stone-950/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-transparent to-stone-950/20" />
        </div>

        <div className="relative z-10 grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-end lg:p-10">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: activeWorld.accentHex }}
              />
              <span className="text-stone-300">Активний режим · {activeWorld.subtitle}</span>
              <span className="text-stone-500">|</span>
              <span className="text-stone-300">{ALL_FORMULAS.length} формул у базі</span>
            </div>

            <h1 className="font-serif text-4xl font-bold tracking-tight text-white sm:text-5xl">
              {activeWorld.name}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-stone-300">
              {activeWorld.tagline}
            </p>

            {/* Mechanics strip */}
            <div className="grid max-w-xl gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3 backdrop-blur-sm">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                  Інтерактивна дія
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {activeWorld.mechanicPrimary}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3 backdrop-blur-sm">
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                  Додаткова механіка
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {activeWorld.mechanicSecondary}
                </div>
              </div>
            </div>

            {/* Active Scope Banner */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-sm">
              <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-stone-100">
                <Layers className="h-4 w-4 text-amber-400" />
                <span>
                  {isFullCourse
                    ? `Загальний мікс курсу: усі ${TOPICS.length} тем (${ALL_FORMULAS.length} формул)`
                    : `Обрано тем: ${selectedTopicIds.length} (${activeFormulas.length} формул)`}
                </span>
              </div>
              {!isFullCourse && (
                <button
                  type="button"
                  onClick={onResetToFullCourse}
                  className="text-xs font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
                >
                  Скинути на повний курс
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCurriculum}
                className="text-xs font-semibold text-stone-300 underline underline-offset-4 hover:text-white"
              >
                Налаштувати теми →
              </button>
            </div>
          </div>

          {/* Right Launch Control Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-white/15 bg-stone-950/85 p-5 backdrop-blur-md">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-mono uppercase tracking-wider text-stone-400">
                  Офлайн-сесія (єдиний офлайн-рейтинг)
                </span>
                <span className="text-xs font-medium text-amber-300">
                  До повторення: {dueCount}
                </span>
              </div>

              <div className="space-y-2" role="radiogroup" aria-label="Вибір режиму гри">
                {SESSION_MODES.map(({ id, label, desc, icon: Icon }) => {
                  const active = sessionType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSessionType(id)}
                      className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? 'border-amber-400 bg-amber-400/15 text-white'
                          : 'border-white/10 bg-white/5 text-stone-300 hover:border-white/25 hover:bg-white/10'
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          active ? 'text-amber-400' : 'text-stone-400'
                        }`}
                      />
                      <div>
                        <div className="text-sm font-bold leading-tight">{label}</div>
                        <div className="mt-0.5 text-xs text-stone-400">{desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  data-start="true"
                  onClick={() => onStartSession(selectedWorld, sessionType)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-bold text-stone-950 transition-transform active:scale-[0.99]"
                  style={{ backgroundColor: activeWorld.accentHex }}
                >
                  Грати у «{activeWorld.name}»
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenTeamLobby}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white hover:bg-white/20"
                >
                  <Users className="h-4 w-4" />
                  Командна гра
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6 Interactive Game Modes Grid */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-bold text-stone-900">
              6 інтерактивних режимів гри
            </h2>
            <p className="text-sm text-stone-600">
              У кожному режимі правильна відповідь відкриває реальну дію: знешкодження бомби, злам
              консолі, збір скарбів або будівництво вежі.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-stone-600">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Опанування курсу: {overallMastery}%
            </span>
            <span className="flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-orange-600" />
              29 розділів (7–11 класи)
            </span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORLD_CONFIGS.map((world) => {
            const isSelected = world.id === selectedWorld;
            return (
              <button
                key={world.id}
                type="button"
                data-testid={`world-card-${world.id}`}
                onClick={() => onSelectWorld(world.id)}
                className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-stone-900 bg-stone-900 text-white shadow-lg ring-2 ring-stone-900 ring-offset-2 ring-offset-[#F9F7F3]'
                    : 'border-stone-200 bg-white text-stone-900 hover:border-stone-400 hover:shadow-md'
                }`}
              >
                <div className="relative h-36 w-full overflow-hidden bg-stone-900">
                  <img
                    src={world.image}
                    alt={world.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                    <span className="font-serif text-xl font-bold text-white">{world.name}</span>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: world.accentHex }}
                    />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div
                      className={`text-xs font-mono uppercase tracking-wider ${
                        isSelected ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      {world.subtitle}
                    </div>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        isSelected ? 'text-stone-300' : 'text-stone-600'
                      }`}
                    >
                      {world.mechanicPrimary} · {world.mechanicSecondary}
                    </p>
                  </div>

                  <div
                    className={`mt-3 flex items-center justify-between border-t pt-2.5 text-xs font-bold ${
                      isSelected
                        ? 'border-white/10 text-amber-400'
                        : 'border-stone-100 text-stone-800'
                    }`}
                  >
                    <span>{isSelected ? 'Обрано для старту' : 'Обрати режим'}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
};
