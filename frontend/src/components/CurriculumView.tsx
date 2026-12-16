import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckSquare,
  ChevronRight,
  Compass,
  Layers,
  Moon,
  RotateCw,
  Search,
  Sparkles,
  Square,
  Sun,
  Swords,
  X,
} from 'lucide-react';
import { TOPICS, ALL_TOPIC_IDS, WORLD_CONFIGS } from '../data/topics';
import { ALL_FORMULAS } from '../data/formulas';
import sources from '../data/formulas/sources.json';
import physicsConcepts from '../data/formulas/physics-concepts.json';
import type { FormulaItem, SessionType, SrsMap, Subject, WorldMode } from '../types/curriculum';
import { getTopicMastery } from '../engine/srs';
import { MasteryMeter } from './MasteryMeter';
import { FitFormula, fitInlineSegments } from './FitFormula';
import { MathConditions, MathFormula } from './MathFormula';
import { referenceFormulaLayout } from './referenceFormulaLayout';
import { Modal } from './Modal';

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
    <div key={formula.id} ref={fitInlineSegments} className="my-2 text-xs text-ink-2">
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
    <div className="mt-2 text-xs text-ink-2">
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
      <figcaption className="text-xs leading-relaxed text-ink-2">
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
        <path d="M45 150 L45 115 L250 45 L250 150 Z" fill="rgba(52, 211, 153, 0.18)" />
        <path d="M45 115 L250 45" fill="none" stroke="#10b981" strokeWidth="3" />
        <path d="M45 115 H250 M45 45 H250 M250 45 V150" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeDasharray="4 4" />
        <circle cx="45" cy="115" r="3" fill="#10b981" />
        <circle cx="250" cy="45" r="3" fill="#10b981" />
        <text x="14" y="119" fontSize="12" fill="currentColor">2</text><text x="14" y="49" fontSize="12" fill="currentColor">6</text>
        <text x="42" y="166" fontSize="12" fill="currentColor">0</text><text x="246" y="166" fontSize="12" fill="currentColor">2</text>
        <text x="45" y="16" fontSize="12" fill="currentColor">v, м/с</text><text x="255" y="176" fontSize="12" fill="currentColor">t, с</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">Площа зафарбованої трапеції — переміщення; нахил прямої — прискорення.</figcaption>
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
        <polyline points={points} fill="none" stroke="#10b981" strokeWidth="3" />
        <path d="M45 70 H112.5 V150 M45 110 H180 V150" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeDasharray="4 4" />
        <circle cx="112.5" cy="70" r="3" fill="#10b981" /><circle cx="180" cy="110" r="3" fill="#10b981" />
        <text x="9" y="74" fontSize="12" fill="currentColor">200</text><text x="9" y="114" fontSize="12" fill="currentColor">100</text>
        <text x="102" y="166" fontSize="12" fill="currentColor">0,5</text><text x="177" y="166" fontSize="12" fill="currentColor">1</text>
        <text x="45" y="16" fontSize="12" fill="currentColor">p, кПа</text><text x="250" y="176" fontSize="12" fill="currentColor">V, л</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">На обох позначених точках pV = 100 кПа·л; температура і кількість газу сталі.</figcaption>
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
        <path d="M60 35 H150 L210 115 M60 35 L210 101.67" fill="none" stroke="#10b981" strokeWidth="2" />
        <circle cx="120" cy="75" r="3" fill="currentColor" /><circle cx="180" cy="75" r="3" fill="currentColor" />
        <text x="113" y="94" fontSize="12" fill="currentColor">F</text><text x="176" y="66" fontSize="12" fill="currentColor">F</text>
      </svg>
      <figcaption className="text-xs leading-relaxed text-ink-2">Предмет ліворуч на 30 см; F = 10 см. Промені перетинаються на 15 см праворуч: зображення дійсне та перевернуте.</figcaption>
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
  onOpenDuels: () => void;
  onOpenTutorial: (world?: WorldMode) => void;
  srs: SrsMap;
  onFlashcardReview: (formulaId: string, known: boolean) => void;
  selectedWorld: WorldMode;
}

const BOOK_PAPER_KEY = 'formulariumBookPaper';

function loadBookPaper(): 'dark' | 'light' {
  try {
    return window.localStorage.getItem(BOOK_PAPER_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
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
  onOpenDuels,
  onOpenTutorial,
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
  const [bookPaper, setBookPaper] = useState<'dark' | 'light'>(loadBookPaper);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOK_PAPER_KEY, bookPaper);
    } catch {
      // Ignore private-storage quota errors.
    }
  }, [bookPaper]);

  const toggleBookPaper = () => setBookPaper((p) => (p === 'dark' ? 'light' : 'dark'));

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
    <main className="ui-sheet">
      <div data-book-paper={bookPaper} className="ui-book-sheet">
        {/* Header & Search */}
        <div className="flex flex-col gap-5 border-b border-hair pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="ui-label">
              Книжковий довідник · 7–11 класи та підготовка до НМТ
            </span>
            <h1 className="ui-book-title mt-1.5 text-3xl sm:text-4xl">
              Навчальна програма та довідник формул
            </h1>
            <p className="mt-2 max-w-[66ch] text-sm leading-relaxed text-ink-2">
              Читайте пояснення та флешкартки у книжковому форматі, закріплюйте знання через
              самоперевірку SRS, а потім переходьте в онлайн-дуелі.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleBookPaper}
              aria-pressed={bookPaper === 'light'}
              className="ui-btn ui-btn-secondary !px-3 !text-xs"
              title="Перемкнути вигляд сторінок підручника"
            >
              {bookPaper === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  Темний аркуш
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  Світлий аркуш
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onStartWithTopics(selectedTopicIds, 'training')}
              className="ui-btn ui-btn-primary"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Самоперевірка SRS ({activeSelectionCount})
            </button>
            <button type="button" onClick={onOpenDuels} className="ui-btn ui-btn-gold">
              <Swords className="h-4 w-4" aria-hidden="true" />
              У дуель →
            </button>
          </div>
        </div>

      {/* Filters + Presets */}
      <div className="mt-5 space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук формули, величини чи теми"
              aria-label="Пошук формули"
              className="ui-input !pl-9"
            />
          </div>

          <div role="group" aria-label="Предмет" className="ui-segment-track shrink-0">
            {(
              [
                { id: 'all', label: 'Усі' },
                { id: 'math', label: 'Математика' },
                { id: 'physics', label: 'Фізика' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={subjectFilter === item.id}
                onClick={() => setSubjectFilter(item.id)}
                className="ui-choice flex-1 whitespace-nowrap !min-h-8 !px-3 !text-xs lg:flex-none"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Клас" className="ui-segment-track shrink-0">
            {(['all', 7, 8, 9, 10, 11] as const).map((g) => (
              <button
                key={String(g)}
                type="button"
                aria-pressed={gradeFilter === g}
                onClick={() => setGradeFilter(g)}
                className="ui-choice flex-1 whitespace-nowrap !min-h-8 !px-2.5 !text-xs lg:flex-none"
              >
                {g === 'all' ? 'Усі' : `${g} кл`}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Topic Presets */}
        <div role="group" aria-label="Швидкі набори" className="flex flex-wrap items-center gap-1.5">
          <span className="ui-label mr-1 flex items-center gap-1">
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
                className="ui-choice !min-h-8 !px-2.5 !text-xs"
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive 3D Modes Tutorial Strip (shown outside active search) */}
      {searchResults === null && (
        <section
          aria-label="Інтерактивний туторіал 3D-режимів"
          className="mt-5 flex flex-col gap-3 border-y border-hair py-3.5 xl:flex-row xl:items-center xl:justify-between"
        >
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="ui-label flex items-center gap-1.5 text-ink-2">
              <Compass className="h-3.5 w-3.5 text-mark" aria-hidden="true" />
              Інтерактивний туторіал 3D-режимів
            </span>
            <span className="text-xs text-ink-2">
              Спробуйте механіки дуелей наживо без очок і таймера.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {WORLD_CONFIGS.map((w) => (
              <button
                key={w.id}
                type="button"
                data-testid={`study-tutorial-${w.id}`}
                onClick={() => onOpenTutorial(w.id)}
                className="ui-choice whitespace-nowrap !min-h-8 !gap-1.5 !px-2.5 !text-xs"
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: w.accentHex }}
                  aria-hidden="true"
                />
                {w.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onOpenTutorial()}
              className="ui-link whitespace-nowrap !min-h-8 px-2 !text-xs"
            >
              Відкрити туторіал →
            </button>
          </div>
        </section>
      )}

      {/* Instant Search Results View */}
      {searchResults !== null ? (
        <section className="mt-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
            <h2 className="ui-book-heading text-xl" role="status">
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
                      <FitFormula latex={f.latex} visualLatex={referenceFormulaLayout(f)} displayMode />
                    </div>
                    <FormulaConditions formula={f} />
                    <p className="text-[13px] leading-relaxed text-ink-2">{f.intuition}</p>
                    <FormulaSources formula={f} />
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
        <div className="mt-7 space-y-8">
          {branches.map((group) => (
            <section key={group.branch}>
              <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-3 border-b border-hair pb-2">
                <h2 className="ui-book-heading text-xl">{group.branch}</h2>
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
                      className={`ui-card flex min-w-0 flex-col justify-between p-4 transition-colors ${
                        isChecked
                          ? 'border-ink/50 bg-sheet-2'
                          : 'hover:border-line'
                      }`}
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => toggleTopic(topic.id)}
                          aria-pressed={isChecked}
                          aria-label={`Обрати тему ${topic.title}`}
                          className="flex min-h-10 w-full cursor-pointer items-start gap-2.5 text-left"
                        >
                          {isChecked ? (
                            <CheckSquare
                              className="mt-0.5 h-4 w-4 shrink-0 text-ink"
                              aria-hidden="true"
                            />
                          ) : (
                            <Square
                              className="mt-0.5 h-4 w-4 shrink-0 text-ink-3"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            <span className="block text-[15px] font-semibold leading-snug text-ink">
                              {topic.title}
                            </span>
                            <span className="mt-0.5 block font-mono text-[11px] text-ink-3">
                              {topic.grades} · {count} {pluralFormulas(count)}
                            </span>
                          </span>
                        </button>

                        <p className="mt-2.5 text-[13px] leading-relaxed text-ink-2">
                          {topic.description}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <MasteryMeter percent={mastery} />

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenTopicId(topic.id);
                              setFlashcardIndex(null);
                              setFlashcardFlipped(false);
                              setConceptsOpen(false);
                            }}
                            className="ui-link !min-h-8"
                          >
                            Довідник і картки
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartWithTopics([topic.id], 'training')}
                            className="ui-btn ui-btn-secondary !min-h-8 !px-2.5 !text-xs"
                          >
                            Самоперевірка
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
          <div data-book-paper={bookPaper} className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-hair px-4 py-3.5 sm:px-6">
              <div>
                <div className="ui-label">
                  {openTopic.branch} · {openTopic.grades} · {openTopicFormulas.length}{' '}
                  {pluralFormulas(openTopicFormulas.length)}
                </div>
                <h2 className="ui-book-heading mt-0.5 text-xl sm:text-2xl">{openTopic.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleBookPaper}
                  aria-pressed={bookPaper === 'light'}
                  aria-label="Перемкнути світлий або темний аркуш"
                  className="ui-icon-btn"
                  title={bookPaper === 'light' ? 'Темний аркуш' : 'Світлий аркуш'}
                >
                  {bookPaper === 'light' ? (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOpenTopicId(null)}
                  aria-label="Закрити довідник"
                  className="ui-icon-btn"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Sub-bar: Codex vs Flashcards */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair bg-well px-4 py-2.5 sm:px-6">
              <div className="ui-segment-track flex-wrap">
                <button
                  type="button"
                  aria-pressed={flashcardIndex === null && !conceptsOpen}
                  onClick={() => { setFlashcardIndex(null); setConceptsOpen(false); }}
                  className="ui-choice !min-h-8 !px-2.5 !text-xs"
                >
                  Усі формули ({openTopicFormulas.length})
                </button>
                <button
                  type="button"
                  aria-pressed={flashcardIndex !== null}
                  onClick={() => {
                    setFlashcardIndex(0);
                    setFlashcardFlipped(false);
                    setConceptsOpen(false);
                  }}
                  className="ui-choice !min-h-8 !px-2.5 !text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Флешкартки SRS
                </button>
                {openConcepts.length > 0 && (
                  <button
                    type="button"
                    aria-pressed={conceptsOpen}
                    className="ui-choice !min-h-8 !px-2.5 !text-xs"
                    onClick={() => { setFlashcardIndex(null); setConceptsOpen(true); }}
                  >
                    Пояснення ({openConcepts.length})
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const tid = openTopic.id;
                  setOpenTopicId(null);
                  onStartWithTopics([tid], 'training');
                }}
                className="ui-btn ui-btn-primary !min-h-8 !px-3 !text-xs"
              >
                Самоперевірка теми
              </button>
            </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {conceptsOpen ? (
              <div className="space-y-4">
                {openConcepts.map((concept) => (
                  <article key={concept.id} className="ui-card p-4">
                    <h3 className="text-sm font-bold">{concept.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed">{concept.body}</p>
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
                          <FormulaConditions formula={card} />
                          <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-accent">
                            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                            Натисніть, щоб перевернути картку
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="ui-label normal-case">{card.title}</span>
                          <div className="ui-formula ui-formula-wrap my-4 w-full px-3 py-3 text-xl sm:text-2xl">
                            <FitFormula latex={card.latex} visualLatex={referenceFormulaLayout(card)} displayMode />
                          </div>
                          <FormulaConditions formula={card} />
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

                    {flashcardFlipped && <FormulaSources formula={card} />}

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

                      <div className="ui-formula ui-formula-wrap my-3 px-3 py-3 text-center text-lg">
                        <FitFormula latex={f.latex} visualLatex={referenceFormulaLayout(f)} displayMode />
                      </div>

                      <FormulaConditions formula={f} />
                      <p className="text-[13px] leading-relaxed text-ink-2">{f.intuition}</p>
                      <FormulaSources formula={f} />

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
          </div>
        </Modal>
      )}
      </div>
    </main>
  );
};
