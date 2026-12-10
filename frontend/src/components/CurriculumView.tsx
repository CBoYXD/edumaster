import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckSquare,
  ChevronRight,
  Layers,
  Play,
  RotateCw,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { TOPICS, ALL_TOPIC_IDS } from '../data/topics';
import { ALL_FORMULAS } from '../data/formulas';
import type { FormulaItem, SessionType, SrsMap, Subject, WorldMode } from '../types/curriculum';
import { getTopicMastery } from '../engine/srs';
import { MasteryMeter } from './MasteryMeter';
import { FitFormula } from './FitFormula';
import { MathFormula } from './MathFormula';
import { Modal } from './Modal';

function pluralFormulas(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return 'формул';
  if (last === 1) return 'формула';
  if (last >= 2 && last <= 4) return 'формули';
  return 'формул';
}

interface CurriculumViewProps {
  selectedTopicIds: string[];
  onChangeSelectedTopics: (ids: string[]) => void;
  onStartWithTopics: (topicIds: string[], sessionType: SessionType) => void;
  srs: SrsMap;
  onFlashcardReview: (formulaId: string, known: boolean) => void;
  selectedWorld: WorldMode;
}

const PRESETS: Array<{ label: string; topicIds: string[] }> = [
  { label: 'Повний курс (280)', topicIds: [] },
  {
    label: 'Уся математика',
    topicIds: TOPICS.filter((t) => t.subject === 'math').map((t) => t.id),
  },
  {
    label: 'Уся фізика',
    topicIds: TOPICS.filter((t) => t.subject === 'physics').map((t) => t.id),
  },
  {
    label: 'Уся тригонометрія',
    topicIds: ['alg-trig-base', 'alg-trig-adv'],
  },
  {
    label: 'Похідні та первісні',
    topicIds: ['alg-deriv', 'alg-integ'],
  },
  {
    label: 'Планіметрія + Стереометрія',
    topicIds: ['geo-tri', 'geo-quad', 'geo-circ', 'geo-vec', 'geo-stereo-poly', 'geo-stereo-round'],
  },
  {
    label: 'Алгебра 7–9 кл.',
    topicIds: ['alg-fsu', 'alg-powers', 'alg-quad', 'alg-prog'],
  },
];

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  selectedTopicIds,
  onChangeSelectedTopics,
  onStartWithTopics,
  srs,
  onFlashcardReview,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<'all' | Subject>('all');
  const [gradeFilter, setGradeFilter] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [openTopicId, setOpenTopicId] = useState<string | null>(null);
  const [flashcardIndex, setFlashcardIndex] = useState<number | null>(null);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedTopicIds), [selectedTopicIds]);

  const formulasByTopic = useMemo(() => {
    const map: Record<string, FormulaItem[]> = {};
    for (const f of ALL_FORMULAS) {
      if (!map[f.topicId]) map[f.topicId] = [];
      map[f.topicId].push(f);
    }
    return map;
  }, []);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return ALL_FORMULAS.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.topicTitle.toLowerCase().includes(q) ||
        f.intuition.toLowerCase().includes(q) ||
        f.variables.some(
          (v) => v.name.toLowerCase().includes(q) || v.symbol.toLowerCase().includes(q),
        ),
    );
  }, [search]);

  const filteredTopics = useMemo(() => {
    return TOPICS.filter((t) => {
      if (subjectFilter !== 'all' && t.subject !== subjectFilter) return false;
      if (gradeFilter !== 'all') {
        const list = formulasByTopic[t.id] ?? [];
        if (!list.some((f) => f.grade === gradeFilter)) return false;
      }
      return true;
    });
  }, [subjectFilter, gradeFilter, formulasByTopic]);

  const branches = useMemo(() => {
    const grouped: Array<{ branch: string; subject: Subject; topics: typeof filteredTopics }> = [];
    for (const t of filteredTopics) {
      let existing = grouped.find((g) => g.branch === t.branch);
      if (!existing) {
        existing = { branch: t.branch, subject: t.subject, topics: [] };
        grouped.push(existing);
      }
      existing.topics.push(t);
    }
    return grouped;
  }, [filteredTopics]);

  const toggleTopic = (id: string) => {
    const next = new Set(selectedTopicIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChangeSelectedTopics(Array.from(next));
  };

  const openTopicFormulas = useMemo(() => {
    if (!openTopicId) return [];
    const list = formulasByTopic[openTopicId] ?? [];
    if (gradeFilter === 'all') return list;
    return list.filter((f) => f.grade === gradeFilter);
  }, [openTopicId, formulasByTopic, gradeFilter]);

  const openTopic = openTopicId ? TOPICS.find((t) => t.id === openTopicId) : null;

  const activeSelectionCount =
    selectedTopicIds.length === 0
      ? ALL_FORMULAS.length
      : ALL_FORMULAS.filter((f) => selectedSet.has(f.topicId)).length;

  return (
    <main className="ui-sheet">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 border-b-[3px] border-double border-ink pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="ui-label !text-accent">
            Повний кодифікатор · 7–11 класи та підготовка до НМТ
          </span>
          <h1 className="ui-title mt-1 text-2xl sm:text-3xl lg:text-4xl">
            Навчальна програма та довідник формул
          </h1>
          <p className="mt-1.5 max-w-[70ch] text-sm text-ink-2">
            Оберіть конкретні розділи для точкового тренування, відкрийте картки з поясненнями або
            запустіть загальний мікс з усіх {ALL_FORMULAS.length} формул.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onStartWithTopics(selectedTopicIds, 'training')}
            className="ui-btn ui-btn-primary"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Тренувати ({activeSelectionCount})
          </button>
          <button
            type="button"
            onClick={() => onStartWithTopics(selectedTopicIds, 'timed')}
            className="ui-btn ui-btn-secondary"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            Забіг на час
          </button>
        </div>
      </div>

      {/* Filters + Presets */}
      <div className="mt-4 space-y-3">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук формули, величини чи теми"
              aria-label="Пошук формули"
              className="ui-input !pl-10"
            />
          </div>

          <div role="group" aria-label="Предмет" className="flex gap-1.5 lg:col-span-3">
            {(
              [
                { id: 'all', label: 'Усі предмети' },
                { id: 'math', label: 'Математика' },
                { id: 'physics', label: 'Фізика' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={subjectFilter === item.id}
                onClick={() => setSubjectFilter(item.id)}
                className="ui-choice flex-1 !px-1"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Клас" className="flex gap-1.5 lg:col-span-4">
            {(['all', 7, 8, 9, 10, 11] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                aria-pressed={gradeFilter === g}
                onClick={() => setGradeFilter(g)}
                className="ui-choice flex-1 whitespace-nowrap !px-0.5"
              >
                {g === 'all' ? 'Усі' : `${g} кл`}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Topic Presets */}
        <div role="group" aria-label="Швидкі набори" className="flex flex-wrap items-center gap-2">
          <span className="ui-label flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Швидкі набори:
          </span>
          {PRESETS.map((preset) => {
            const isExact =
              preset.topicIds.length === 0
                ? selectedTopicIds.length === 0 || selectedTopicIds.length === ALL_TOPIC_IDS.length
                : preset.topicIds.length === selectedTopicIds.length &&
                  preset.topicIds.every((id) => selectedSet.has(id));
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={isExact}
                onClick={() => onChangeSelectedTopics(preset.topicIds)}
                className="ui-choice"
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Search Results View */}
      {searchResults !== null ? (
        <section className="mt-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
            <h2 className="ui-heading text-xl" role="status">
              Знайдено формул: {searchResults.length}
            </h2>
            <button type="button" onClick={() => setSearch('')} className="ui-link">
              Очистити пошук
            </button>
          </div>
          {searchResults.length === 0 ? (
            <div className="ui-notice p-8 text-center text-sm">
              За запитом «{search}» формул не знайдено. Спробуйте інше ключове слово.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {searchResults.map((f) => {
                const mastery = srs[f.id]?.mastery ?? 0;
                return (
                  <div key={f.id} className="ui-card min-w-0 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="ui-label">
                          {f.topicTitle} · {f.grade} кл.
                        </span>
                        <h3 className="text-base font-bold">{f.title}</h3>
                      </div>
                      <span className="font-mono text-xs font-bold">{mastery}%</span>
                    </div>
                    <div className="ui-formula ui-formula-wrap my-3 px-3 py-3 text-center text-lg">
                      <FitFormula latex={f.latex} displayMode />
                    </div>
                    <p className="text-[13px] leading-relaxed text-ink-2">{f.intuition}</p>
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-hair pt-2 text-xs text-ink-2">
                      {f.variables.map((v, idx) => (
                        <span key={idx} className="inline-flex items-baseline gap-1">
                          <span className="font-semibold text-ink">
                            <MathFormula latex={v.symbol} />
                          </span>
                          <span>
                            — {v.name}
                            {v.unit && v.unit !== '—' ? ` (${v.unit})` : ''}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* Structured Branches & 29 Topics Map */
        <div className="mt-5 space-y-7">
          {branches.map((group) => (
            <section key={group.branch}>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3 border-b-2 border-ink pb-1.5">
                <h2 className="ui-heading text-xl">{group.branch}</h2>
                <span className="ui-label">
                  {group.subject === 'math' ? 'Математика' : 'Фізика'} · {group.topics.length}{' '}
                  {group.topics.length === 1
                    ? 'розділ'
                    : group.topics.length < 5
                      ? 'розділи'
                      : 'розділів'}
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {group.topics.map((topic) => {
                  const count = (formulasByTopic[topic.id] ?? []).length;
                  const mastery = getTopicMastery(topic.id, ALL_FORMULAS, srs);
                  const isChecked = selectedSet.has(topic.id);

                  return (
                    <div
                      key={topic.id}
                      className={`ui-card flex min-w-0 flex-col justify-between p-3.5 ${
                        isChecked ? '!border-[3px] !border-accent' : ''
                      }`}
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => toggleTopic(topic.id)}
                          aria-pressed={isChecked}
                          aria-label={`Обрати тему ${topic.title}`}
                          className="flex min-h-11 w-full cursor-pointer items-start gap-2.5 text-left"
                        >
                          {isChecked ? (
                            <CheckSquare
                              className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="mt-0.5 h-5 w-5 shrink-0 text-ink-2"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            <span className="block text-[15px] font-extrabold leading-snug">
                              <span className={isChecked ? 'ui-mark' : ''}>{topic.title}</span>
                            </span>
                            <span className="mt-0.5 block font-mono text-xs text-ink-2">
                              {topic.grades} · {count} {pluralFormulas(count)}
                            </span>
                          </span>
                        </button>

                        <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                          {topic.description}
                        </p>
                      </div>

                      <div className="mt-3">
                        <MasteryMeter percent={mastery} />

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopicId(topic.id);
                              setFlashcardIndex(null);
                              setFlashcardFlipped(false);
                            }}
                            className="ui-link"
                          >
                            Довідник і картки
                            <ChevronRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartWithTopics([topic.id], 'training')}
                            className="ui-btn ui-btn-secondary"
                          >
                            Тренувати
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Topic Formula Sheet & Flashcards Modal */}
      {openTopic && (
        <Modal
          label={`Довідник: ${openTopic.title}`}
          onClose={() => setOpenTopicId(null)}
          className="max-w-4xl"
        >
          <div className="flex items-start justify-between gap-3 border-b-2 border-ink px-4 py-3 sm:px-6">
            <div>
              <div className="ui-label">
                {openTopic.branch} · {openTopic.grades} · {openTopicFormulas.length}{' '}
                {pluralFormulas(openTopicFormulas.length)}
              </div>
              <h2 className="ui-heading mt-0.5 text-xl sm:text-2xl">{openTopic.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setOpenTopicId(null)}
              aria-label="Закрити довідник"
              className="ui-icon-btn"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Sub-bar: Codex vs Flashcards */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-sheet-2 px-4 py-2 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={flashcardIndex === null}
                onClick={() => setFlashcardIndex(null)}
                className="ui-choice"
              >
                Усі формули ({openTopicFormulas.length})
              </button>
              <button
                type="button"
                aria-pressed={flashcardIndex !== null}
                onClick={() => {
                  setFlashcardIndex(0);
                  setFlashcardFlipped(false);
                }}
                className="ui-choice"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Флешкартки SRS
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const tid = openTopic.id;
                setOpenTopicId(null);
                onStartWithTopics([tid], 'training');
              }}
              className="ui-btn ui-btn-primary"
            >
              Грати по цій темі
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {flashcardIndex !== null && openTopicFormulas[flashcardIndex] ? (
              /* Interactive Flashcard Mode */
              (() => {
                const card = openTopicFormulas[flashcardIndex];
                return (
                  <div className="mx-auto max-w-xl">
                    <div className="ui-label mb-2 flex flex-wrap items-center justify-between gap-x-3">
                      <span>
                        Картка {flashcardIndex + 1} із {openTopicFormulas.length}
                      </span>
                      <span>Опанування: {srs[card.id]?.mastery ?? 0}%</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setFlashcardFlipped((v) => !v)}
                      className="ui-panel flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center p-4 text-center sm:p-8"
                    >
                      {!flashcardFlipped ? (
                        <>
                          <span className="ui-label">Згадайте формулу</span>
                          <h3 className="ui-heading mt-3 text-2xl">{card.title}</h3>
                          <p className="mt-3 text-sm text-ink-2">{card.detectiveClue}</p>
                          <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-accent">
                            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                            Натисніть, щоб перевернути картку
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="ui-label normal-case">{card.title}</span>
                          <div className="ui-formula ui-formula-wrap my-4 w-full px-3 py-3 text-xl sm:text-2xl">
                            <FitFormula latex={card.latex} displayMode />
                          </div>
                          <p className="text-sm leading-relaxed">{card.intuition}</p>
                          <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-ink-2">
                            {card.variables.map((v, i) => (
                              <span key={i} className="inline-flex items-baseline gap-1">
                                <span className="font-semibold text-ink">
                                  <MathFormula latex={v.symbol} />
                                </span>
                                <span>
                                  — {v.name}
                                  {v.unit && v.unit !== '—' ? ` (${v.unit})` : ''}
                                </span>
                              </span>
                            ))}
                          </div>
                        </>
                      )}
                    </button>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onFlashcardReview(card.id, false);
                          setFlashcardFlipped(false);
                          setFlashcardIndex((flashcardIndex + 1) % openTopicFormulas.length);
                        }}
                        className="ui-btn ui-btn-secondary !border-bad"
                      >
                        <RotateCw className="h-4 w-4 shrink-0 text-bad" aria-hidden="true" />
                        Повторити пізніше
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onFlashcardReview(card.id, true);
                          setFlashcardFlipped(false);
                          setFlashcardIndex((flashcardIndex + 1) % openTopicFormulas.length);
                        }}
                        className="ui-btn ui-btn-primary"
                      >
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Пам’ятаю формулу
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              /* Full Reference List */
              <div className="grid gap-3 md:grid-cols-2">
                {openTopicFormulas.map((f) => {
                  const mastery = srs[f.id]?.mastery ?? 0;
                  return (
                    <div key={f.id} className="ui-card min-w-0 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[11px] text-ink-2">
                            {f.grade} клас · складність ×{f.difficulty.toFixed(1)}
                          </span>
                          <h3 className="text-sm font-bold">{f.title}</h3>
                        </div>
                        <span className="font-mono text-xs font-bold">{mastery}%</span>
                      </div>

                      <div className="ui-formula ui-formula-wrap my-3 px-3 py-3 text-center text-base">
                        <FitFormula latex={f.latex} displayMode />
                      </div>

                      <p className="text-[13px] leading-relaxed text-ink-2">{f.intuition}</p>

                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-hair pt-2 text-xs text-ink-2">
                        {f.variables.map((v, i) => (
                          <span key={i} className="inline-flex items-baseline gap-1">
                            <span className="font-semibold text-ink">
                              <MathFormula latex={v.symbol} />
                            </span>
                            <span>
                              — {v.name}
                              {v.unit && v.unit !== '—' ? ` [${v.unit}]` : ''}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Modal>
      )}
    </main>
  );
};
