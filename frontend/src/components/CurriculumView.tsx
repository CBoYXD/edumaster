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
import sources from '../data/formulas/sources.json';
import physicsConcepts from '../data/formulas/physics-concepts.json';
import type { FormulaItem, SessionType, SrsMap, Subject, WorldMode } from '../types/curriculum';
import { getTopicMastery } from '../engine/srs';
import { MathConditions, MathFormula } from './MathFormula';

function pluralFormulas(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return 'формул';
  if (last === 1) return 'формула';
  if (last >= 2 && last <= 4) return 'формули';
  return 'формул';
}

function FormulaConditions({ formula }: { formula: FormulaItem }) {
  if (!formula.relation?.conditions) return null;
  return (
    <div className="my-2 text-xs text-stone-600">
      Умови: <MathConditions latex={formula.relation.conditions} />
    </div>
  );
}

function FormulaSources({ formula }: { formula: Pick<FormulaItem, 'sources'> }) {
  const references = (formula.sources ?? [])
    .map((id) => sources.sources.find((source) => source.id === id))
    .filter((source) => source !== undefined);
  if (!references.length) return null;
  return (
    <div className="mt-2 text-xs text-stone-600">
      Джерела:{' '}
      {references.map((source, index) => (
        <React.Fragment key={source.id}>
          {index > 0 && ', '}
          {source.url ? (
            <a className="underline" href={source.url} target="_blank" rel="noreferrer">
              {source.title}
              {source.status === 'unverified' && ' (не перевірено)'}
              {source.status === 'partial' && ' (частково перевірено)'}
            </a>
          ) : (
            <span>{source.title}</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

function LensSignDiagram() {
  return (
    <figure className="my-3">
      <svg viewBox="0 0 300 120" role="img" aria-label="Предмет і два альтернативні положення зображення відносно тонкої лінзи" className="h-auto w-full">
        <line x1="10" y1="65" x2="290" y2="65" stroke="currentColor" />
        <line x1="150" y1="15" x2="150" y2="110" stroke="currentColor" strokeWidth="2" />
        <line x1="45" y1="65" x2="45" y2="30" stroke="currentColor" strokeWidth="2" />
        <path d="M40 37 L45 30 L50 37" fill="none" stroke="currentColor" strokeWidth="2" />
        <line x1="100" y1="65" x2="100" y2="37" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" />
        <path d="M95 44 L100 37 L105 44" fill="none" stroke="currentColor" strokeWidth="2" />
        <line x1="245" y1="65" x2="245" y2="100" stroke="currentColor" strokeWidth="2" />
        <path d="M240 93 L245 100 L250 93" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="40" y="20" fontSize="14">1</text>
        <text x="95" y="27" fontSize="14">2</text>
        <text x="155" y="23" fontSize="14">3</text>
        <text x="240" y="55" fontSize="14">4</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-stone-700">
        1 — предмет (d &gt; 0); 2 — уявне зображення (f &lt; 0); 3 — лінза; 4 — дійсне зображення (f &gt; 0). Зображення 2 і 4 — альтернативні випадки.
      </figcaption>
    </figure>
  );
}

export function MotionGraphExample() {
  return (
    <figure className="my-3">
      <svg viewBox="0 0 300 180" role="img" aria-label="Графік швидкості: від 2 до 6 метрів за секунду за 2 секунди" className="h-auto w-full">
        <path d="M45 150 H270 M45 150 V25" fill="none" stroke="currentColor" />
        <path d="M45 150 L45 115 L250 45 L250 150 Z" fill="#d1fae5" />
        <path d="M45 115 L250 45" fill="none" stroke="#047857" strokeWidth="3" />
        <path d="M45 115 H250 M45 45 H250 M250 45 V150" fill="none" stroke="#78716c" strokeDasharray="4 4" />
        <circle cx="45" cy="115" r="3" fill="#047857" />
        <circle cx="250" cy="45" r="3" fill="#047857" />
        <text x="14" y="119" fontSize="12">2</text><text x="14" y="49" fontSize="12">6</text>
        <text x="42" y="166" fontSize="12">0</text><text x="246" y="166" fontSize="12">2</text>
        <text x="45" y="16" fontSize="12">v, м/с</text><text x="255" y="176" fontSize="12">t, с</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-stone-700">Площа зафарбованої трапеції — переміщення; нахил прямої — прискорення.</figcaption>
    </figure>
  );
}

export function GasGraphExample() {
  const points = Array.from({ length: 17 }, (_, i) => {
    const x = 112.5 + i * 9;
    return `${x},${150 - 5400 / (x - 45)}`;
  }).join(' ');
  return (
    <figure className="my-3">
      <svg viewBox="0 0 300 180" role="img" aria-label="Ізотерма ідеального газу: 200 кілопаскалів при 0,5 літра і 100 кілопаскалів при 1 літрі" className="h-auto w-full">
        <path d="M45 150 H270 M45 150 V25" fill="none" stroke="currentColor" />
        <polyline points={points} fill="none" stroke="#047857" strokeWidth="3" />
        <path d="M45 70 H112.5 V150 M45 110 H180 V150" fill="none" stroke="#78716c" strokeDasharray="4 4" />
        <circle cx="112.5" cy="70" r="3" fill="#047857" /><circle cx="180" cy="110" r="3" fill="#047857" />
        <text x="9" y="74" fontSize="12">200</text><text x="9" y="114" fontSize="12">100</text>
        <text x="102" y="166" fontSize="12">0,5</text><text x="177" y="166" fontSize="12">1</text>
        <text x="45" y="16" fontSize="12">p, кПа</text><text x="250" y="176" fontSize="12">V, л</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-stone-700">На обох позначених точках pV = 100 кПа·л; температура і кількість газу сталі.</figcaption>
    </figure>
  );
}

export function LensRayExample() {
  return (
    <figure className="my-3">
      <svg viewBox="0 0 300 150" role="img" aria-label="Збиральна лінза: промені від предмета на відстані 30 сантиметрів перетинаються на відстані 15 сантиметрів" className="h-auto w-full">
        <line x1="10" y1="75" x2="290" y2="75" stroke="currentColor" />
        <line x1="150" y1="10" x2="150" y2="140" stroke="currentColor" strokeWidth="2" />
        <path d="M60 75 V35 M55 42 L60 35 L65 42" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M195 75 V95 M190 88 L195 95 L200 88" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M60 35 H150 L210 115 M60 35 L210 101.67" fill="none" stroke="#047857" strokeWidth="2" />
        <circle cx="120" cy="75" r="3" fill="currentColor" /><circle cx="180" cy="75" r="3" fill="currentColor" />
        <text x="113" y="94" fontSize="12">F</text><text x="176" y="66" fontSize="12">F</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-stone-700">Предмет ліворуч на 30 см; F = 10 см. Промені перетинаються на 15 см праворуч: зображення дійсне та перевернуте.</figcaption>
    </figure>
  );
}

export function searchFormulas(
  formulas: FormulaItem[],
  query: string,
  subject: 'all' | Subject,
  grade: number | 'all',
): FormulaItem[] {
  const q = query.trim().toLowerCase();
  return formulas.filter((f) => {
    if (subject !== 'all' && f.subject !== subject) return false;
    if (grade !== 'all' && f.grade !== grade) return false;
    return (
      f.title.toLowerCase().includes(q) ||
      f.topicTitle.toLowerCase().includes(q) ||
      f.intuition.toLowerCase().includes(q) ||
      f.variables.some(
        (v) => v.name.toLowerCase().includes(q) || v.symbol.toLowerCase().includes(q),
      )
    );
  });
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
  { label: `Повний курс (${ALL_FORMULAS.length})`, topicIds: [] },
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
    topicIds: [
      'geo-angles',
      'geo-tri',
      'geo-quad',
      'geo-circ',
      'geo-transf',
      'geo-vec',
      'geo-space',
      'geo-stereo-poly',
      'geo-stereo-round',
    ],
  },
  {
    label: 'Алгебра 7–9 кл.',
    topicIds: [
      'alg-num',
      'alg-fsu',
      'alg-powers',
      'alg-linear',
      'alg-quad',
      'alg-rat',
      'alg-func',
      'alg-prog',
    ],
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
  const [conceptsOpen, setConceptsOpen] = useState(false);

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
    return searchFormulas(ALL_FORMULAS, q, subjectFilter, gradeFilter);
  }, [search, subjectFilter, gradeFilter]);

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
  const openConcepts = physicsConcepts.filter(
    (concept) => concept.topicId === openTopicId &&
      (gradeFilter === 'all' || concept.grades.includes(gradeFilter)),
  );

  const activeSelectionCount =
    selectedTopicIds.length === 0
      ? ALL_FORMULAS.length
      : ALL_FORMULAS.filter((f) => selectedSet.has(f.topicId)).length;

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="text-xs font-mono uppercase tracking-wider text-stone-500">
            Повний кодифікатор · 7–11 класи та підготовка до НМТ
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-stone-900">
            Навчальна програма та довідник формул
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Оберіть конкретні розділи для точкового тренування, відкрийте картки з поясненнями або
            запустіть загальний мікс з усіх {ALL_FORMULAS.length} формул.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onStartWithTopics(selectedTopicIds, 'training')}
            className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-900 hover:bg-stone-100"
          >
            <BookOpen className="h-4 w-4" />
            Тренувати ({activeSelectionCount})
          </button>
          <button
            type="button"
            onClick={() => onStartWithTopics(selectedTopicIds, 'timed')}
            className="flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-stone-800"
          >
            <Play className="h-4 w-4 fill-current" />
            Забіг на час
          </button>
        </div>
      </div>

      {/* Filters + Presets */}
      <div className="mt-5 space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук формули, величини чи теми (наприклад: синус, вектор, Ом)..."
              aria-label="Пошук формули"
              className="w-full rounded-lg border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-800 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white p-1 md:col-span-4">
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
                onClick={() => setSubjectFilter(item.id)}
                className={`flex-1 rounded-md py-1.5 text-xs font-bold transition-colors ${
                  subjectFilter === item.id
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white p-1 md:col-span-3">
            {(['all', 7, 8, 9, 10, 11] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`flex-1 rounded-md py-1.5 text-xs font-bold transition-colors ${
                  gradeFilter === g
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {g === 'all' ? 'Усі' : `${g} кл`}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Topic Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-stone-500">
            <Layers className="h-3.5 w-3.5" />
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
                onClick={() => onChangeSelectedTopics(preset.topicIds)}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isExact
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:border-stone-500'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instant Search Results View */}
      {searchResults !== null ? (
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-stone-700">
              Знайдено формул: {searchResults.length}
            </h2>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-xs font-semibold text-stone-500 hover:text-stone-900"
            >
              Очистити пошук
            </button>
          </div>
          {searchResults.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
              За запитом «{search}» формул не знайдено. Спробуйте інше ключове слово.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {searchResults.map((f) => {
                const mastery = srs[f.id]?.mastery ?? 0;
                return (
                  <div
                    key={f.id}
                    className="min-w-0 rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono uppercase text-stone-500">
                          {f.topicTitle} · {f.grade} кл.
                        </span>
                        <h3 className="text-base font-bold text-stone-900">{f.title}</h3>
                      </div>
                      <span className="font-mono text-xs font-semibold text-stone-500">
                        {mastery}%
                      </span>
                    </div>
                    <div className="my-3 overflow-x-auto rounded-lg bg-stone-50 px-3 py-3 text-center text-sm text-stone-900 sm:text-lg">
                      <MathFormula latex={f.latex} displayMode />
                    </div>
                    <FormulaConditions formula={f} />
                    <p className="text-xs leading-relaxed text-stone-600">{f.intuition}</p>
                    <FormulaSources formula={f} />
                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-500">
                      {f.variables.map((v, idx) => (
                        <span key={idx} className="inline-flex items-baseline gap-1">
                          <span className="font-semibold text-stone-900">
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
        <div className="mt-6 space-y-8">
          {branches.map((group) => (
            <section key={group.branch}>
              <div className="mb-3 flex items-center justify-between border-b border-stone-200/80 pb-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-sm ${
                      group.subject === 'math' ? 'bg-indigo-600' : 'bg-emerald-600'
                    }`}
                  />
                  <h2 className="font-serif text-xl font-bold text-stone-900">{group.branch}</h2>
                </div>
                <span className="text-xs font-mono text-stone-500">
                  {group.topics.length}{' '}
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
                      className={`flex flex-col justify-between rounded-xl border bg-white p-4 transition-all ${
                        isChecked
                          ? 'border-stone-900 ring-1 ring-stone-900'
                          : 'border-stone-200 hover:border-stone-400'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleTopic(topic.id)}
                            aria-pressed={isChecked}
                            aria-label={`Обрати тему ${topic.title}`}
                            className="flex items-start gap-2.5 text-left"
                          >
                            {isChecked ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-stone-900" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                            )}
                            <div>
                              <h3 className="text-sm font-bold leading-snug text-stone-900">
                                {topic.title}
                              </h3>
                              <span className="mt-0.5 block font-mono text-[11px] text-stone-500">
                                {topic.grades} · {count} {pluralFormulas(count)}
                              </span>
                            </div>
                          </button>
                          <span className="font-mono text-xs font-bold text-stone-700">
                            {mastery}%
                          </span>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-stone-600">
                          {topic.description}
                        </p>
                      </div>

                      <div className="mt-4">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              group.subject === 'math' ? 'bg-indigo-600' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${mastery}%` }}
                          />
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopicId(topic.id);
                              setFlashcardIndex(null);
                              setFlashcardFlipped(false);
                              setConceptsOpen(false);
                            }}
                            className="flex items-center gap-1 text-xs font-bold text-stone-700 hover:text-stone-950"
                          >
                            Довідник і картки
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartWithTopics([topic.id], 'training')}
                            className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-900 hover:bg-stone-200"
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Довідник: ${openTopic.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#F9F7F3] shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 bg-white px-6 py-4">
              <div>
                <div className="font-mono text-xs text-stone-500">
                  {openTopic.branch} · {openTopic.grades} · {openTopicFormulas.length}{' '}
                  {pluralFormulas(openTopicFormulas.length)}
                </div>
                <h2 className="mt-0.5 font-serif text-2xl font-bold text-stone-900">
                  {openTopic.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenTopicId(null)}
                aria-label="Закрити довідник"
                className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Sub-bar: Codex vs Flashcards */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-6 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardIndex(null);
                    setConceptsOpen(false);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                    flashcardIndex === null && !conceptsOpen
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  Усі формули ({openTopicFormulas.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardIndex(0);
                    setFlashcardFlipped(false);
                    setConceptsOpen(false);
                  }}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold ${
                    flashcardIndex !== null
                      ? 'bg-amber-500 text-stone-950'
                      : 'text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Флешкартки SRS
                </button>
                {openConcepts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFlashcardIndex(null);
                      setConceptsOpen(true);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold ${
                      conceptsOpen ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    Пояснення ({openConcepts.length})
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const tid = openTopic.id;
                    setOpenTopicId(null);
                    onStartWithTopics([tid], 'training');
                  }}
                  className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-stone-800"
                >
                  Грати по цій темі
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {conceptsOpen ? (
                <div className="space-y-4">
                  {openConcepts.map((concept) => (
                    <article key={concept.id} className="rounded-xl border border-stone-200 bg-white p-4">
                      <h3 className="text-sm font-bold text-stone-900">{concept.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-stone-700">{concept.body}</p>
                      {'diagram' in concept && concept.diagram === 'lens-signs' && <LensSignDiagram />}
                      {'diagram' in concept && concept.diagram === 'motion-graph' && <MotionGraphExample />}
                      {'diagram' in concept && concept.diagram === 'gas-graph' && <GasGraphExample />}
                      {'diagram' in concept && concept.diagram === 'lens-ray-example' && <LensRayExample />}
                      <FormulaSources formula={concept} />
                    </article>
                  ))}
                </div>
              ) : flashcardIndex !== null && openTopicFormulas[flashcardIndex] ? (
                /* Interactive Flashcard Mode */
                (() => {
                  const card = openTopicFormulas[flashcardIndex];
                  return (
                    <div className="mx-auto max-w-xl">
                      <div className="mb-3 flex items-center justify-between text-xs font-mono text-stone-500">
                        <span>
                          Картка {flashcardIndex + 1} із {openTopicFormulas.length}
                        </span>
                        <span>Опанування: {srs[card.id]?.mastery ?? 0}%</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setFlashcardFlipped((v) => !v)}
                        className="flex min-h-[260px] w-full flex-col items-center justify-center rounded-2xl border-2 border-stone-300 bg-white p-4 text-center shadow-sm transition-colors hover:border-stone-500 sm:p-8"
                      >
                        {!flashcardFlipped ? (
                          <>
                            <span className="font-mono text-xs uppercase tracking-wider text-stone-400">
                              Згадайте формулу
                            </span>
                            <h3 className="mt-3 font-serif text-2xl font-bold text-stone-900">
                              {card.title}
                            </h3>
                            <p className="mt-3 text-sm text-stone-600">{card.detectiveClue}</p>
                            <FormulaConditions formula={card} />
                            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                              <RotateCw className="h-3.5 w-3.5" />
                              Натисніть, щоб перевернути картку
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-xs uppercase tracking-wider text-emerald-700">
                              {card.title}
                            </span>
                            <div className="my-4 max-w-full text-xs text-stone-950 sm:text-2xl">
                              <MathFormula latex={card.latex} displayMode />
                            </div>
                            <FormulaConditions formula={card} />
                            <p className="text-sm leading-relaxed text-stone-700">
                              {card.intuition}
                            </p>
                            <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-stone-500">
                              {card.variables.map((v, i) => (
                                <span key={i} className="inline-flex items-baseline gap-1">
                                  <span className="font-semibold text-stone-900">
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

                      {flashcardFlipped && <FormulaSources formula={card} />}

                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            onFlashcardReview(card.id, false);
                            setFlashcardFlipped(false);
                            setFlashcardIndex((flashcardIndex + 1) % openTopicFormulas.length);
                          }}
                          className="rounded-xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-800 hover:bg-red-100"
                        >
                          Повторити пізніше
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onFlashcardReview(card.id, true);
                            setFlashcardFlipped(false);
                            setFlashcardIndex((flashcardIndex + 1) % openTopicFormulas.length);
                          }}
                          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-4 w-4" />
                          Пам’ятаю формулу
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                /* Full Reference List */
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {openTopicFormulas.map((f) => {
                    const mastery = srs[f.id]?.mastery ?? 0;
                    return (
                      <div
                        key={f.id}
                        className="min-w-0 rounded-xl border border-stone-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-[11px] text-stone-400">
                              {f.grade} клас · складність ×{f.difficulty.toFixed(1)}
                            </span>
                            <h3 className="text-sm font-bold text-stone-900">{f.title}</h3>
                          </div>
                          <span className="font-mono text-xs font-bold text-stone-600">
                            {mastery}%
                          </span>
                        </div>

                        <div className="my-3 overflow-x-auto rounded-lg bg-stone-50 px-3 py-3 text-center text-xs text-stone-950 sm:text-base">
                          <MathFormula latex={f.latex} displayMode />
                        </div>

                        <FormulaConditions formula={f} />

                        <p className="text-xs leading-relaxed text-stone-600">{f.intuition}</p>
                        <FormulaSources formula={f} />

                        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-500">
                          {f.variables.map((v, i) => (
                            <span key={i} className="inline-flex items-baseline gap-1">
                              <span className="font-semibold text-stone-900">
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
          </div>
        </div>
      )}
    </main>
  );
};
