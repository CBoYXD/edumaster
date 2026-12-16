import type {
  GameTask,
  ModeDifficulty,
  Subject,
} from '../types/curriculum';
import { CORE_FORMULAS, CORE_TOPIC_IDS } from '../data/curatedCatalog';
import { createRng, type Rng } from './prng';

export interface ProblemSpec {
  id: string;
  topicId: string;
  subject: Subject;
  formulaId?: string;
  difficulty: number;
  title: string;
  questionText: string;
  promptLatex?: string;
  /** Answer as plain string/number (when `isLatex: false`) or LaTeX (when `isLatex: true`). */
  answer: string;
  isLatex?: boolean;
  /** If set, task uses numeric solve input (`terminal_ddos`) instead of 4-option MCQ. */
  numericAnswer?: string;
  distractors?: string[];
  explanation: string;
}

export interface ProblemTemplate {
  id: string;
  topicId: string;
  subject: Subject;
  minDiff?: number;
  build: (rng: Rng, difficulty: ModeDifficulty) => ProblemSpec;
}

function uniqueDistractors(
  correct: string,
  candidates: string[],
  rng: Rng,
  fallbackNum?: number,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>([correct.trim()]);
  for (const c of candidates) {
    const trimmed = c.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length === 3) return out;
  }
  const base = fallbackNum ?? (Number.isFinite(Number(correct)) ? Number(correct) : 12);
  const offsets = [1, -1, 2, -2, 4, -4, 5, 10, 3, -3, 6, 8];
  for (const off of rng.shuffle(offsets)) {
    const cand = String(Math.round((base + off) * 100) / 100);
    if (!seen.has(cand)) {
      seen.add(cand);
      out.push(cand);
      if (out.length === 3) return out;
    }
  }
  let k = 1;
  while (out.length < 3) {
    const cand = `${correct} (${k++})`;
    if (!seen.has(cand)) {
      seen.add(cand);
      out.push(cand);
    }
  }
  return out;
}

function makeMcqOptions(
  rng: Rng,
  correct: string,
  distractorCandidates: string[],
  isLatex = false,
  fallbackNum?: number,
) {
  const wrongs = uniqueDistractors(correct, distractorCandidates, rng, fallbackNum);
  return rng.shuffle([
    { id: 'correct', label: correct, isLatex },
    ...wrongs.map((label, i) => ({ id: `d-${i}`, label, isLatex })),
  ]);
}

function firstFormulaInTopic(topicId: string): string | undefined {
  return CORE_FORMULAS.find((f) => f.topicId === topicId)?.id;
}

const PYTHAGOREAN_TRIPLES: Array<[number, number, number]> = [
  [3, 4, 5],
  [5, 12, 13],
  [6, 8, 10],
  [8, 15, 17],
  [9, 12, 15],
  [7, 24, 25],
];

export const PROBLEM_TEMPLATES: ProblemTemplate[] = [
  // 1. alg-fsu
  {
    id: 'fsu-diff-squares',
    topicId: 'alg-fsu',
    subject: 'math',
    build: (rng, diff) => {
      const a = diff === 'easy' ? rng.int(8, 16) : rng.int(14, 32);
      const b = diff === 'easy' ? rng.int(2, a - 2) : rng.int(4, a - 3);
      const ans = (a - b) * (a + b);
      const numeric = rng.next() > 0.45;
      return {
        id: 'fsu-diff-squares',
        topicId: 'alg-fsu',
        subject: 'math',
        formulaId: 'm-fsu-3',
        difficulty: 1.3,
        title: 'Різниця квадратів',
        questionText: 'Обчисліть значення виразу за формулою скороченого множення:',
        promptLatex: `${a}^2 - ${b}^2 = ?`,
        answer: String(ans),
        numericAnswer: numeric ? String(ans) : undefined,
        distractors: [String((a - b) * (a - b)), String(a * a + b * b), String(2 * (a - b))],
        explanation: `(${a} − ${b})(${a} + ${b}) = ${a - b} · ${a + b} = ${ans}.`,
      };
    },
  },
  {
    id: 'fsu-square-sum',
    topicId: 'alg-fsu',
    subject: 'math',
    build: (rng) => {
      const sum = rng.int(5, 12);
      const prod = rng.int(2, Math.floor((sum * sum) / 4));
      const ans = sum * sum - 2 * prod;
      return {
        id: 'fsu-square-sum',
        topicId: 'alg-fsu',
        subject: 'math',
        formulaId: 'm-fsu-1',
        difficulty: 1.6,
        title: 'Квадрат суми',
        questionText: `Відомо, що a + b = ${sum} і ab = ${prod}. Знайдіть a² + b²:`,
        promptLatex: `a + b = ${sum},\\; ab = ${prod} \\implies a^2 + b^2 = ?`,
        answer: String(ans),
        distractors: [
          String(sum * sum + 2 * prod),
          String(sum * sum - prod),
          String(sum * sum),
        ],
        explanation: `a² + b² = (a + b)² − 2ab = ${sum}² − 2·${prod} = ${sum * sum} − ${2 * prod} = ${ans}.`,
      };
    },
  },

  // 2. alg-powers
  {
    id: 'powers-combine',
    topicId: 'alg-powers',
    subject: 'math',
    build: (rng) => {
      const base = rng.pick([2, 3, 5]);
      const m = rng.int(3, 6);
      const n = rng.int(2, 5);
      const k = m + n - rng.int(2, 4);
      const exp = m + n - k;
      const ans = Math.pow(base, exp);
      return {
        id: 'powers-combine',
        topicId: 'alg-powers',
        subject: 'math',
        formulaId: 'm-pow-1',
        difficulty: 1.3,
        title: 'Властивості степенів',
        questionText: 'Обчисліть значення дробу зі степенями:',
        promptLatex: `\\frac{${base}^{${m}} \\cdot ${base}^{${n}}}{${base}^{${k}}} = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(Math.pow(base, exp + 1)), String(base * exp), String(Math.pow(base, Math.max(1, exp - 1)))],
        explanation: `${base}^(${m} + ${n} − ${k}) = ${base}^${exp} = ${ans}.`,
      };
    },
  },
  {
    id: 'powers-root-prod',
    topicId: 'alg-powers',
    subject: 'math',
    build: (rng) => {
      const x = rng.int(2, 9);
      const y = rng.int(2, 7);
      const p = rng.pick([2, 3, 5]);
      const a = x * x * p;
      const b = y * y * p;
      const ans = x * y * p;
      return {
        id: 'powers-root-prod',
        topicId: 'alg-powers',
        subject: 'math',
        formulaId: 'm-pow-8',
        difficulty: 1.5,
        title: 'Корінь із добутку',
        questionText: 'Обчисліть значення виразу:',
        promptLatex: `\\sqrt{${a} \\cdot ${b}} = ?`,
        answer: String(ans),
        distractors: [String(x + y), String(ans * p), String(x * y)],
        explanation: `√(${a}·${b}) = √(${x}²·${p} · ${y}²·${p}) = ${x}·${y}·${p} = ${ans}.`,
      };
    },
  },

  // 3. alg-quad
  {
    id: 'quad-vieta',
    topicId: 'alg-quad',
    subject: 'math',
    build: (rng) => {
      const x1 = rng.int(-6, 8);
      const x2 = rng.int(-5, 9);
      const b = -(x1 + x2);
      const c = x1 * x2;
      const askSum = rng.next() > 0.45;
      const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
      const signC = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
      const ans = askSum ? x1 + x2 : c;
      return {
        id: 'quad-vieta',
        topicId: 'alg-quad',
        subject: 'math',
        formulaId: askSum ? 'm-quad-4' : 'm-quad-5',
        difficulty: 1.5,
        title: 'Теорема Вієта',
        questionText: askSum
          ? 'Знайдіть суму коренів рівняння x₁ + x₂:'
          : 'Знайдіть добуток коренів рівняння x₁ · x₂:',
        promptLatex: `x^2 ${signB}x ${signC} = 0`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(-ans), String(askSum ? c : x1 + x2), String(ans + 2)],
        explanation: askSum
          ? `За теоремою Вієта x₁ + x₂ = −(${b}) = ${ans}.`
          : `За теоремою Вієта x₁ · x₂ = ${c}.`,
      };
    },
  },
  {
    id: 'quad-discriminant-vertex',
    topicId: 'alg-quad',
    subject: 'math',
    build: (rng) => {
      const a = rng.pick([1, 2]);
      const x0 = rng.int(-5, 6);
      const b = -2 * a * x0;
      const c = rng.int(-8, 8);
      const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
      const signC = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
      return {
        id: 'quad-discriminant-vertex',
        topicId: 'alg-quad',
        subject: 'math',
        formulaId: 'm-quad-7',
        difficulty: 1.4,
        title: 'Вершина параболи',
        questionText: 'Знайдіть абсцису x₀ вершини параболи:',
        promptLatex: `y = ${a === 1 ? '' : a}x^2 ${signB}x ${signC}`,
        answer: String(x0),
        distractors: [String(-x0), String(2 * x0), String(b)],
        explanation: `x₀ = −b/(2a) = −(${b})/(2·${a}) = ${x0}.`,
      };
    },
  },

  // 4. alg-prog
  {
    id: 'prog-arith-nth',
    topicId: 'alg-prog',
    subject: 'math',
    build: (rng) => {
      const a1 = rng.int(-5, 12);
      const d = rng.int(2, 7);
      const n = rng.int(6, 15);
      const an = a1 + (n - 1) * d;
      return {
        id: 'prog-arith-nth',
        topicId: 'alg-prog',
        subject: 'math',
        formulaId: 'm-prog-1',
        difficulty: 1.4,
        title: 'Арифметична прогресія',
        questionText: `Дано арифметичну прогресію: a₁ = ${a1}, різниця d = ${d}. Знайдіть a_${n}:`,
        promptLatex: `a_1 = ${a1},\\; d = ${d} \\implies a_{${n}} = ?`,
        answer: String(an),
        numericAnswer: rng.next() > 0.5 ? String(an) : undefined,
        distractors: [String(a1 + n * d), String(a1 + (n - 2) * d), String(an + d)],
        explanation: `a_${n} = a₁ + (${n} − 1)·d = ${a1} + ${n - 1}·${d} = ${an}.`,
      };
    },
  },
  {
    id: 'prog-geom-sum',
    topicId: 'alg-prog',
    subject: 'math',
    build: (rng) => {
      const denom = rng.pick([2, 3, 4]); // q = 1/denom
      const k = rng.int(2, 8);
      const b1 = k * (denom - 1);
      const sum = k * denom;
      return {
        id: 'prog-geom-sum',
        topicId: 'alg-prog',
        subject: 'math',
        formulaId: 'm-prog-9',
        difficulty: 1.7,
        title: 'Нескінченна геометрична прогресія',
        questionText: `Знайдіть суму нескінченно спадної геометричної прогресії, якщо b₁ = ${b1}, q = 1/${denom}:`,
        promptLatex: `b_1 = ${b1},\\; q = \\frac{1}{${denom}} \\implies S = ?`,
        answer: String(sum),
        distractors: [String(b1 * denom), String(sum + denom), String(b1)],
        explanation: `S = b₁ / (1 − q) = ${b1} / (1 − 1/${denom}) = ${b1} / (${denom - 1}/${denom}) = ${sum}.`,
      };
    },
  },

  // 5. alg-log
  {
    id: 'log-eval',
    topicId: 'alg-log',
    subject: 'math',
    build: (rng) => {
      const base = rng.pick([2, 3, 4, 5]);
      const exp = rng.int(2, base === 2 ? 6 : 4);
      const val = Math.pow(base, exp);
      return {
        id: 'log-eval',
        topicId: 'alg-log',
        subject: 'math',
        formulaId: 'm-log-1',
        difficulty: 1.4,
        title: 'Обчислення логарифма',
        questionText: 'Знайдіть значення логарифма:',
        promptLatex: `\\log_{${base}} ${val} = ?`,
        answer: String(exp),
        numericAnswer: rng.next() > 0.5 ? String(exp) : undefined,
        distractors: [String(exp + 1), String(Math.max(1, exp - 1)), String(val / base)],
        explanation: `${base}^${exp} = ${val}, отже log_${base}(${val}) = ${exp}.`,
      };
    },
  },
  {
    id: 'log-sum',
    topicId: 'alg-log',
    subject: 'math',
    build: (rng) => {
      const base = rng.pick([2, 3, 6]);
      const k = rng.int(1, 3);
      const target = Math.pow(base, k);
      const a = rng.pick([2, 3, 4, 5]);
      const b = target / a;
      if (!Number.isInteger(b) || b <= 1) {
        const x = base * base;
        return {
          id: 'log-sum',
          topicId: 'alg-log',
          subject: 'math',
          formulaId: 'm-log-3',
          difficulty: 1.6,
          title: 'Сума логарифмів',
          questionText: 'Обчисліть суму логарифмів:',
          promptLatex: `\\log_{${base}} ${base} + \\log_{${base}} ${x} = ?`,
          answer: '3',
          distractors: ['2', '4', String(base)],
          explanation: `log_${base}(${base}·${x}) = log_${base}(${base}³) = 3.`,
        };
      }
      return {
        id: 'log-sum',
        topicId: 'alg-log',
        subject: 'math',
        formulaId: 'm-log-3',
        difficulty: 1.6,
        title: 'Сума логарифмів',
        questionText: 'Обчисліть суму логарифмів:',
        promptLatex: `\\log_{${base}} ${a} + \\log_{${base}} ${b} = ?`,
        answer: String(k),
        distractors: [String(k + 1), String(k + 2), String(a + b)],
        explanation: `log_${base}(${a}·${b}) = log_${base}(${target}) = ${k}.`,
      };
    },
  },

  // 6. alg-trig-base
  {
    id: 'trig-pyth',
    topicId: 'alg-trig-base',
    subject: 'math',
    build: (rng) => {
      const [a, b, c] = rng.pick(PYTHAGOREAN_TRIPLES);
      const ans = `${b}/${c}`;
      return {
        id: 'trig-pyth',
        topicId: 'alg-trig-base',
        subject: 'math',
        formulaId: 'm-trig-b1',
        difficulty: 1.6,
        title: 'Основна тригонометрична тотожність',
        questionText: `Дано sin α = ${a}/${c} (кут α у І чверті). Знайдіть cos α:`,
        promptLatex: `\\sin\\alpha = \\frac{${a}}{${c}},\\; 0 < \\alpha < \\frac{\\pi}{2} \\implies \\cos\\alpha = ?`,
        answer: `\\frac{${b}}{${c}}`,
        isLatex: true,
        distractors: [`\\frac{${c - a}}{${c}}`, `\\frac{${a}}{${b}}`, `-\\frac{${b}}{${c}}`],
        explanation: `cos α = √(1 − sin²α) = √(1 − ${a * a}/${c * c}) = √(${b * b}/${c * c}) = ${ans}.`,
      };
    },
  },
  {
    id: 'trig-deg-rad',
    topicId: 'alg-trig-base',
    subject: 'math',
    build: (rng) => {
      const deg = rng.pick([30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330]);
      const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
      const g = gcd(deg, 180);
      const num = deg / g;
      const den = 180 / g;
      const ansLatex = den === 1 ? `${num}\\pi` : num === 1 ? `\\frac{\\pi}{${den}}` : `\\frac{${num}\\pi}{${den}}`;
      return {
        id: 'trig-deg-rad',
        topicId: 'alg-trig-base',
        subject: 'math',
        formulaId: 'm-trig-b7',
        difficulty: 1.3,
        title: 'Градуси та радіани',
        questionText: `Переведіть кут ${deg}° у радіанну міру:`,
        promptLatex: `${deg}^\\circ = ?\\;\\text{рад}`,
        answer: ansLatex,
        isLatex: true,
        distractors: [
          `\\frac{${num + 1}\\pi}{${den}}`,
          `\\frac{\\pi}{${den + 1}}`,
          `\\frac{${den}\\pi}{${num}}`,
        ],
        explanation: `${deg}° · π / 180° = ${num}π/${den}.`,
      };
    },
  },

  // 7. alg-trig-adv
  {
    id: 'trig-double-cos',
    topicId: 'alg-trig-adv',
    subject: 'math',
    build: (rng) => {
      const num = rng.pick([1, 2, 3]);
      const den = rng.pick([4, 5]);
      // cos(2a) = 1 - 2 sin^2(a)
      const valNum = den * den - 2 * num * num;
      const valDen = den * den;
      const gcd = (x: number, y: number): number => (y === 0 ? Math.abs(x) : gcd(y, x % y));
      const g = gcd(valNum, valDen);
      const sNum = valNum / g;
      const sDen = valDen / g;
      const ans = sNum < 0 ? `-\\frac{${Math.abs(sNum)}}{${sDen}}` : `\\frac{${sNum}}{${sDen}}`;
      return {
        id: 'trig-double-cos',
        topicId: 'alg-trig-adv',
        subject: 'math',
        formulaId: 'm-trig-a5',
        difficulty: 1.8,
        title: 'Косинус подвійного кута',
        questionText: `Обчисліть cos 2α, якщо sin α = ${num}/${den}:`,
        promptLatex: `\\sin\\alpha = \\frac{${num}}{${den}} \\implies \\cos 2\\alpha = ?`,
        answer: ans,
        isLatex: true,
        distractors: [
          `\\frac{${num * 2}}{${den}}`,
          `\\frac{${sDen - Math.abs(sNum)}}{${sDen}}`,
          `\\frac{${sNum + 1}}{${sDen}}`,
        ],
        explanation: `cos 2α = 1 − 2sin²α = 1 − 2·(${num}/${den})² = ${sNum}/${sDen}.`,
      };
    },
  },

  // 8. alg-deriv
  {
    id: 'deriv-point',
    topicId: 'alg-deriv',
    subject: 'math',
    build: (rng) => {
      const a = rng.int(2, 6);
      const b = rng.int(1, 9);
      const c = rng.int(1, 11);
      const x0 = rng.int(1, 5);
      const ans = 2 * a * x0 + b;
      return {
        id: 'deriv-point',
        topicId: 'alg-deriv',
        subject: 'math',
        formulaId: 'm-der-3',
        difficulty: 1.6,
        title: 'Похідна в точці',
        questionText: `Обчисліть значення похідної f'(${x0}) для функції:`,
        promptLatex: `f(x) = ${a}x^2 + ${b}x - ${c}, \\quad f'(${x0}) = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(a * x0 + b), String(2 * a * x0), String(a * x0 * x0 + b * x0)],
        explanation: `f'(x) = ${2 * a}x + ${b} ⇒ f'(${x0}) = ${2 * a}·${x0} + ${b} = ${ans}.`,
      };
    },
  },

  // 9. alg-integ
  {
    id: 'integ-definite',
    topicId: 'alg-integ',
    subject: 'math',
    build: (rng) => {
      const k = rng.int(1, 4) * 3; // divisible by 3 -> 3*x^2 gives integer x^3
      const a = rng.int(0, 2);
      const b = a + rng.int(1, 3);
      const coef = k / 3;
      const ans = coef * (b * b * b - a * a * a);
      return {
        id: 'integ-definite',
        topicId: 'alg-integ',
        subject: 'math',
        formulaId: 'm-int-9',
        difficulty: 1.8,
        title: 'Визначений інтеграл',
        questionText: 'Обчисліть визначений інтеграл за формулою Ньютона — Лейбніца:',
        promptLatex: `\\int_{${a}}^{${b}} ${k}x^2\\,dx = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(k * (b * b - a * a)), String(coef * b * b), String(ans + k)],
        explanation: `Первісна F(x) = ${coef}x³. F(${b}) − F(${a}) = ${coef}·(${b}³ − ${a}³) = ${ans}.`,
      };
    },
  },

  // 10. alg-comb
  {
    id: 'comb-choose',
    topicId: 'alg-comb',
    subject: 'math',
    build: (rng) => {
      const n = rng.int(5, 9);
      const k = rng.pick([2, 3]);
      const comb = k === 2 ? (n * (n - 1)) / 2 : (n * (n - 1) * (n - 2)) / 6;
      return {
        id: 'comb-choose',
        topicId: 'alg-comb',
        subject: 'math',
        formulaId: 'm-comb-4',
        difficulty: 1.6,
        title: 'Комбінації Cₙᵏ',
        questionText: `Скількома способами можна обрати ${k} гравці з ${n} кандидатів?`,
        promptLatex: `C_{${n}}^{${k}} = ?`,
        answer: String(comb),
        numericAnswer: rng.next() > 0.5 ? String(comb) : undefined,
        distractors: [String(n * (n - 1)), String(n * k), String(comb + n)],
        explanation: `C_${n}^${k} = ${n}! / (${k}!·${n - k}!) = ${comb}.`,
      };
    },
  },

  // 11. geo-tri
  {
    id: 'geo-tri-pyth',
    topicId: 'geo-tri',
    subject: 'math',
    build: (rng) => {
      const [a, b, c] = rng.pick(PYTHAGOREAN_TRIPLES);
      const askHyp = rng.next() > 0.45;
      const ans = askHyp ? c : b;
      return {
        id: 'geo-tri-pyth',
        topicId: 'geo-tri',
        subject: 'math',
        formulaId: 'm-tri-2',
        difficulty: 1.3,
        title: 'Теорема Піфагора',
        questionText: askHyp
          ? `Катети прямокутного трикутника дорівнюють ${a} см і ${b} см. Знайдіть гіпотенузу:`
          : `Гіпотенуза прямокутного трикутника ${c} см, один із катетів ${a} см. Знайдіть другий катет:`,
        promptLatex: askHyp ? `c = \\sqrt{${a}^2 + ${b}^2} = ?` : `b = \\sqrt{${c}^2 - ${a}^2} = ?`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [String(askHyp ? a + b : c - a), String(ans + 2), String(Math.max(1, ans - 2))],
        explanation: askHyp
          ? `c = √(${a}² + ${b}²) = √${a * a + b * b} = ${c} см.`
          : `b = √(${c}² − ${a}²) = √${c * c - a * a} = ${b} см.`,
      };
    },
  },
  {
    id: 'geo-tri-area',
    topicId: 'geo-tri',
    subject: 'math',
    build: (rng) => {
      const a = rng.int(4, 14) * 2;
      const h = rng.int(3, 13);
      const s = (a * h) / 2;
      return {
        id: 'geo-tri-area',
        topicId: 'geo-tri',
        subject: 'math',
        formulaId: 'm-tri-3',
        difficulty: 1.2,
        title: 'Площа трикутника',
        questionText: `Основа трикутника a = ${a} см, висота h = ${h} см. Знайдіть площу S (у см²):`,
        promptLatex: `S = \\frac{1}{2} \\cdot ${a} \\cdot ${h} = ?`,
        answer: String(s),
        distractors: [String(a * h), String(s + h), String(a + h)],
        explanation: `S = ½ · a · h = ½ · ${a} · ${h} = ${s} см².`,
      };
    },
  },

  // 12. geo-quad
  {
    id: 'geo-trapezoid',
    topicId: 'geo-quad',
    subject: 'math',
    build: (rng) => {
      const a = rng.int(4, 12);
      const b = a + rng.int(2, 8) * 2;
      const h = rng.int(3, 10);
      const s = ((a + b) / 2) * h;
      return {
        id: 'geo-trapezoid',
        topicId: 'geo-quad',
        subject: 'math',
        formulaId: firstFormulaInTopic('geo-quad'),
        difficulty: 1.4,
        title: 'Площа трапеції',
        questionText: `Основи трапеції дорівнюють ${a} см і ${b} см, висота — ${h} см. Знайдіть площу трапеції (у см²):`,
        promptLatex: `S = \\frac{${a} + ${b}}{2} \\cdot ${h} = ?`,
        answer: String(s),
        numericAnswer: rng.next() > 0.5 ? String(s) : undefined,
        distractors: [String((a + b) * h), String((a * b) / 2), String(s + h)],
        explanation: `S = (${a} + ${b}) / 2 · ${h} = ${(a + b) / 2} · ${h} = ${s} см².`,
      };
    },
  },

  // 13. geo-circ
  {
    id: 'geo-circle-area',
    topicId: 'geo-circ',
    subject: 'math',
    build: (rng) => {
      const r = rng.int(3, 12);
      const askArea = rng.next() > 0.4;
      const coef = askArea ? r * r : 2 * r;
      return {
        id: 'geo-circle-area',
        topicId: 'geo-circ',
        subject: 'math',
        formulaId: askArea ? 'm-cir-2' : 'm-cir-1',
        difficulty: 1.3,
        title: askArea ? 'Площа круга' : 'Довжина кола',
        questionText: askArea
          ? `Знайдіть площу круга радіуса R = ${r} см (у відповіді залиште π):`
          : `Знайдіть довжину кола радіуса R = ${r} см (у відповіді залиште π):`,
        promptLatex: `R = ${r} \\implies ${askArea ? 'S' : 'C'} = ?`,
        answer: `${coef}\\pi`,
        isLatex: true,
        distractors: [
          `${askArea ? 2 * r : r * r}\\pi`,
          `${r}\\pi`,
          `${coef + r}\\pi`,
        ],
        explanation: askArea
          ? `S = πR² = π·${r}² = ${coef}π см².`
          : `C = 2πR = 2π·${r} = ${coef}π см.`,
      };
    },
  },

  // 14. geo-vec
  {
    id: 'geo-vec-dot',
    topicId: 'geo-vec',
    subject: 'math',
    build: (rng) => {
      const x1 = rng.int(-5, 7);
      const y1 = rng.int(-5, 7);
      const x2 = rng.int(-5, 7);
      const y2 = rng.int(-5, 7);
      const ans = x1 * x2 + y1 * y2;
      return {
        id: 'geo-vec-dot',
        topicId: 'geo-vec',
        subject: 'math',
        formulaId: firstFormulaInTopic('geo-vec'),
        difficulty: 1.5,
        title: 'Скалярний добуток векторів',
        questionText: 'Знайдіть скалярний добуток векторів a · b:',
        promptLatex: `\\vec{a}(${x1};\\; ${y1}), \\quad \\vec{b}(${x2};\\; ${y2})`,
        answer: String(ans),
        numericAnswer: rng.next() > 0.5 ? String(ans) : undefined,
        distractors: [
          String(x1 * y2 - y1 * x2),
          String(x1 * x2 - y1 * y2),
          String(x1 + x2 + y1 + y2),
        ],
        explanation: `a · b = (${x1})·(${x2}) + (${y1})·(${y2}) = ${x1 * x2} + ${y1 * y2} = ${ans}.`,
      };
    },
  },

  // 15. geo-stereo-poly
  {
    id: 'geo-pyramid-vol',
    topicId: 'geo-stereo-poly',
    subject: 'math',
    build: (rng) => {
      const sBase = rng.int(4, 15) * 3;
      const h = rng.int(4, 12);
      const v = (sBase * h) / 3;
      return {
        id: 'geo-pyramid-vol',
        topicId: 'geo-stereo-poly',
        subject: 'math',
        formulaId: firstFormulaInTopic('geo-stereo-poly'),
        difficulty: 1.5,
        title: 'Об’єм піраміди',
        questionText: `Площа основи піраміди S = ${sBase} см², а її висота H = ${h} см. Знайдіть об’єм піраміди (у см³):`,
        promptLatex: `V = \\frac{1}{3} \\cdot ${sBase} \\cdot ${h} = ?`,
        answer: String(v),
        distractors: [String(sBase * h), String((sBase * h) / 2), String(v + sBase)],
        explanation: `V = ⅓ · S_осн · H = ⅓ · ${sBase} · ${h} = ${v} см³.`,
      };
    },
  },

  // 16. geo-stereo-round
  {
    id: 'geo-cylinder-cone',
    topicId: 'geo-stereo-round',
    subject: 'math',
    build: (rng) => {
      const r = rng.int(2, 6);
      const h = rng.int(2, 5) * 3;
      const isCone = rng.next() > 0.5;
      const coef = isCone ? (r * r * h) / 3 : r * r * h;
      return {
        id: 'geo-cylinder-cone',
        topicId: 'geo-stereo-round',
        subject: 'math',
        formulaId: firstFormulaInTopic('geo-stereo-round'),
        difficulty: 1.6,
        title: isCone ? 'Об’єм конуса' : 'Об’єм циліндра',
        questionText: isCone
          ? `Радіус основи конуса R = ${r} см, висота H = ${h} см. Знайдіть об’єм V:`
          : `Радіус основи циліндра R = ${r} см, висота H = ${h} см. Знайдіть об’єм V:`,
        promptLatex: `R = ${r},\\; H = ${h} \\implies V = ?`,
        answer: `${coef}\\pi`,
        isLatex: true,
        distractors: [
          `${isCone ? r * r * h : 2 * r * h}\\pi`,
          `${r * h}\\pi`,
          `${coef + r * r}\\pi`,
        ],
        explanation: isCone
          ? `V = ⅓·πR²H = ⅓·π·${r}²·${h} = ${coef}π см³.`
          : `V = πR²H = π·${r}²·${h} = ${coef}π см³.`,
      };
    },
  },

  // 17. phy-measure
  {
    id: 'phy-scale-div',
    topicId: 'phy-measure',
    subject: 'physics',
    build: (rng) => {
      const step = rng.pick([1, 2, 5, 10]);
      const n = rng.pick([5, 10]);
      const x1 = rng.int(0, 4) * 10;
      const x2 = x1 + step * n;
      return {
        id: 'phy-scale-div',
        topicId: 'phy-measure',
        subject: 'physics',
        formulaId: 'p-meas-1',
        difficulty: 1.2,
        title: 'Ціна поділки приладу',
        questionText: `Між поділками ${x1} і ${x2} на шкалі приладу міститься ${n} проміжків. Яка ціна поділки?`,
        promptLatex: `c = \\frac{${x2} - ${x1}}{${n}} = ?`,
        answer: String(step),
        numericAnswer: rng.next() > 0.5 ? String(step) : undefined,
        distractors: [String(step * 2), String(step + n), String(x2 - x1)],
        explanation: `c = (${x2} − ${x1}) / ${n} = ${x2 - x1} / ${n} = ${step}.`,
      };
    },
  },

  // 18. phy-kin
  {
    id: 'phy-kin-uniform',
    topicId: 'phy-kin',
    subject: 'physics',
    build: (rng) => {
      const v = rng.int(4, 24);
      const t = rng.int(3, 14);
      const s = v * t;
      const askSpeed = rng.next() > 0.55;
      return {
        id: 'phy-kin-uniform',
        topicId: 'phy-kin',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-kin'),
        difficulty: 1.2,
        title: askSpeed ? 'Швидкість руху' : 'Шлях при рівномірному русі',
        questionText: askSpeed
          ? `Тіло подолало ${s} м за ${t} с. Знайдіть швидкість руху v (у м/с):`
          : `Тіло рухається зі швидкістю ${v} м/с протягом ${t} с. Знайдіть шлях s (у м):`,
        promptLatex: askSpeed ? `v = \\frac{${s}}{${t}} = ?` : `s = ${v} \\cdot ${t} = ?`,
        answer: String(askSpeed ? v : s),
        numericAnswer: rng.next() > 0.5 ? String(askSpeed ? v : s) : undefined,
        distractors: askSpeed
          ? [String(s * t), String(v + t), String(v + 2)]
          : [String(Math.round(v / t) + 1), String(v + t), String(s + v)],
        explanation: askSpeed
          ? `v = s / t = ${s} / ${t} = ${v} м/с.`
          : `s = v · t = ${v} · ${t} = ${s} м.`,
      };
    },
  },
  {
    id: 'phy-kin-accel',
    topicId: 'phy-kin',
    subject: 'physics',
    build: (rng) => {
      const v0 = rng.int(2, 10);
      const a = rng.int(2, 6);
      const t = rng.int(2, 6) * 2;
      const s = v0 * t + (a * t * t) / 2;
      return {
        id: 'phy-kin-accel',
        topicId: 'phy-kin',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-kin'),
        difficulty: 1.6,
        title: 'Рівноприскорений рух',
        questionText: `Початкова швидкість тіла v₀ = ${v0} м/с, прискорення a = ${a} м/с². Який шлях воно пройде за t = ${t} с?`,
        promptLatex: `s = ${v0}\\cdot${t} + \\frac{${a}\\cdot${t}^2}{2} = ?`,
        answer: String(s),
        distractors: [String(v0 * t + a * t * t), String(v0 * t + a * t), String((a * t * t) / 2)],
        explanation: `s = v₀t + at²/2 = ${v0 * t} + ${(a * t * t) / 2} = ${s} м.`,
      };
    },
  },

  // 19. phy-dyn
  {
    id: 'phy-dyn-newton',
    topicId: 'phy-dyn',
    subject: 'physics',
    build: (rng) => {
      const m = rng.int(2, 16);
      const a = rng.int(2, 9);
      const f = m * a;
      const askMass = rng.next() > 0.6;
      return {
        id: 'phy-dyn-newton',
        topicId: 'phy-dyn',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-dyn'),
        difficulty: 1.2,
        title: 'Другий закон Ньютона',
        questionText: askMass
          ? `Під дією сили ${f} Н тіло набуває прискорення ${a} м/с². Знайдіть масу тіла m (у кг):`
          : `Тіло масою ${m} кг рухається з прискоренням ${a} м/с². Знайдіть рівнодійну силу F (у Н):`,
        promptLatex: askMass ? `m = \\frac{${f}}{${a}} = ?` : `F = ${m} \\cdot ${a} = ?`,
        answer: String(askMass ? m : f),
        numericAnswer: rng.next() > 0.5 ? String(askMass ? m : f) : undefined,
        distractors: askMass
          ? [String(f * a), String(m + a), String(m + 2)]
          : [String(m + a), String(f + m), String(Math.max(1, f - a))],
        explanation: askMass
          ? `m = F / a = ${f} / ${a} = ${m} кг.`
          : `F = m · a = ${m} · ${a} = ${f} Н.`,
      };
    },
  },

  // 20. phy-stat
  {
    id: 'phy-stat-pressure',
    topicId: 'phy-stat',
    subject: 'physics',
    build: (rng) => {
      const rho = rng.pick([800, 1000]);
      const h = rng.int(2, 8);
      const pKpa = (rho * 10 * h) / 1000;
      return {
        id: 'phy-stat-pressure',
        topicId: 'phy-stat',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-stat'),
        difficulty: 1.5,
        title: 'Гідростатичний тиск',
        questionText: `Густина рідини ρ = ${rho} кг/м³, глибина h = ${h} м (g = 10 м/с²). Знайдіть тиск рідини (у кПа):`,
        promptLatex: `p = \\rho g h = ${rho} \\cdot 10 \\cdot ${h} = ?\\;\\text{кПа}`,
        answer: String(pKpa),
        distractors: [String(pKpa * 10), String(pKpa / 2), String(h * 10)],
        explanation: `p = ${rho} · 10 · ${h} = ${pKpa * 1000} Па = ${pKpa} кПа.`,
      };
    },
  },

  // 21. phy-cons
  {
    id: 'phy-cons-ke',
    topicId: 'phy-cons',
    subject: 'physics',
    build: (rng) => {
      const m = rng.int(2, 10) * 2;
      const v = rng.int(2, 9);
      const ek = (m * v * v) / 2;
      return {
        id: 'phy-cons-ke',
        topicId: 'phy-cons',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-cons'),
        difficulty: 1.5,
        title: 'Кінетична енергія',
        questionText: `Тіло масою ${m} кг рухається зі швидкістю ${v} м/с. Знайдіть кінетичну енергію (у Дж):`,
        promptLatex: `E_{\\text{к}} = \\frac{${m} \\cdot ${v}^2}{2} = ?`,
        answer: String(ek),
        numericAnswer: rng.next() > 0.5 ? String(ek) : undefined,
        distractors: [String(m * v * v), String((m * v) / 2), String(m * v)],
        explanation: `E_к = mv²/2 = (${m} · ${v * v}) / 2 = ${ek} Дж.`,
      };
    },
  },

  // 22. phy-osc
  {
    id: 'phy-osc-wave',
    topicId: 'phy-osc',
    subject: 'physics',
    build: (rng) => {
      const lam = rng.int(2, 12);
      const nu = rng.int(3, 15);
      const v = lam * nu;
      return {
        id: 'phy-osc-wave',
        topicId: 'phy-osc',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-osc'),
        difficulty: 1.3,
        title: 'Швидкість хвилі',
        questionText: `Довжина хвилі λ = ${lam} м, частота коливань ν = ${nu} Гц. Знайдіть швидкість поширення хвилі (у м/с):`,
        promptLatex: `v = \\lambda \\nu = ${lam} \\cdot ${nu} = ?`,
        answer: String(v),
        distractors: [String(lam + nu), String(v + lam), String(Math.round(nu / lam) + 1)],
        explanation: `v = λ · ν = ${lam} · ${nu} = ${v} м/с.`,
      };
    },
  },

  // 23. phy-mkt
  {
    id: 'phy-mkt-boyle',
    topicId: 'phy-mkt',
    subject: 'physics',
    build: (rng) => {
      const p1 = rng.int(1, 4) * 100;
      const v1 = rng.int(2, 6);
      const k = rng.pick([2, 3]);
      const v2 = v1 * k;
      const p2 = (p1 * v1) / v2;
      return {
        id: 'phy-mkt-boyle',
        topicId: 'phy-mkt',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-mkt'),
        difficulty: 1.5,
        title: 'Ізотермічний процес',
        questionText: `За сталої температури тиск газу був ${p1} кПа при об’ємі ${v1} л. Яким стане тиск (у кПа), якщо об’єм збільшити до ${v2} л?`,
        promptLatex: `p_1 V_1 = p_2 V_2 \\implies p_2 = \\frac{${p1} \\cdot ${v1}}{${v2}} = ?`,
        answer: String(p2),
        distractors: [String(p1 * k), String(p2 + 50), String(p1 - 50)],
        explanation: `За законом Бойля — Маріотта p₂ = ${p1}·${v1}/${v2} = ${p2} кПа.`,
      };
    },
  },

  // 24. phy-thermo
  {
    id: 'phy-thermo-first-law',
    topicId: 'phy-thermo',
    subject: 'physics',
    build: (rng) => {
      const du = rng.int(10, 45) * 10;
      const work = rng.int(5, 25) * 10;
      const q = du + work;
      return {
        id: 'phy-thermo-first-law',
        topicId: 'phy-thermo',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-thermo'),
        difficulty: 1.4,
        title: 'Перший закон термодинаміки',
        questionText: `Газ отримав кількість теплоти Q = ${q} Дж і виконав роботу A = ${work} Дж. На скільки змінилась його внутрішня енергія ΔU (у Дж)?`,
        promptLatex: `Q = \\Delta U + A \\implies \\Delta U = ${q} - ${work} = ?`,
        answer: String(du),
        numericAnswer: rng.next() > 0.5 ? String(du) : undefined,
        distractors: [String(q + work), String(du + 20), String(Math.abs(du - 30))],
        explanation: `ΔU = Q − A = ${q} − ${work} = ${du} Дж.`,
      };
    },
  },

  // 25. phy-estat
  {
    id: 'phy-estat-cap-energy',
    topicId: 'phy-estat',
    subject: 'physics',
    build: (rng) => {
      const c = rng.int(2, 8) * 2; // мкФ
      const u = rng.int(2, 5) * 10; // В
      // W = C * U^2 / 2 (uJ -> mJ: e.g. uJ = 0.5 * c * u^2)
      const wMicro = (c * u * u) / 2;
      return {
        id: 'phy-estat-cap-energy',
        topicId: 'phy-estat',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-estat'),
        difficulty: 1.6,
        title: 'Енергія конденсатора',
        questionText: `Конденсатор ємністю C = ${c} мкФ заряджено до напруги U = ${u} В. Знайдіть енергію електричного поля (у мкДж):`,
        promptLatex: `W = \\frac{${c} \\cdot ${u}^2}{2} = ?\\;\\text{мкДж}`,
        answer: String(wMicro),
        distractors: [String(c * u * u), String((c * u) / 2), String(c * u)],
        explanation: `W = CU²/2 = (${c} · ${u * u}) / 2 = ${wMicro} мкДж.`,
      };
    },
  },

  // 26. phy-dc
  {
    id: 'phy-dc-ohm',
    topicId: 'phy-dc',
    subject: 'physics',
    build: (rng) => {
      const i = rng.int(2, 12);
      const r = rng.int(3, 15);
      const u = i * r;
      const askU = rng.next() > 0.55;
      return {
        id: 'phy-dc-ohm',
        topicId: 'phy-dc',
        subject: 'physics',
        formulaId: 'p-dc-2',
        difficulty: 1.2,
        title: 'Закон Ома для ділянки кола',
        questionText: askU
          ? `Сила струму в резисторі опором ${r} Ом становить ${i} А. Знайдіть напругу U (у В):`
          : `Напруга на резисторі опором ${r} Ом становить ${u} В. Знайдіть силу струму I (у А):`,
        promptLatex: askU ? `U = ${i} \\cdot ${r} = ?` : `I = \\frac{${u}}{${r}} = ?`,
        answer: String(askU ? u : i),
        numericAnswer: rng.next() > 0.5 ? String(askU ? u : i) : undefined,
        distractors: askU
          ? [String(i + r), String(u + r), String(Math.round(r / i) + 2)]
          : [String(u * r), String(i + 2), String(r)],
        explanation: askU ? `U = I · R = ${i} · ${r} = ${u} В.` : `I = U / R = ${u} / ${r} = ${i} А.`,
      };
    },
  },
  {
    id: 'phy-dc-joule',
    topicId: 'phy-dc',
    subject: 'physics',
    build: (rng) => {
      const i = rng.int(2, 5);
      const r = rng.int(3, 10);
      const t = rng.int(2, 6);
      const q = i * i * r * t;
      return {
        id: 'phy-dc-joule',
        topicId: 'phy-dc',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-dc'),
        difficulty: 1.5,
        title: 'Закон Джоуля — Ленца',
        questionText: `По провіднику опором ${r} Ом протягом ${t} с тече струм ${i} А. Яка кількість теплоти виділиться (у Дж)?`,
        promptLatex: `Q = ${i}^2 \\cdot ${r} \\cdot ${t} = ?`,
        answer: String(q),
        distractors: [String(i * r * t), String(i * i * r), String(q + r * t)],
        explanation: `Q = I²Rt = ${i * i} · ${r} · ${t} = ${q} Дж.`,
      };
    },
  },

  // 27. phy-media
  {
    id: 'phy-media-electrolysis',
    topicId: 'phy-media',
    subject: 'physics',
    build: (rng) => {
      const k = rng.pick([1, 2, 3]); // мг/Кл
      const i = rng.int(2, 5);
      const t = rng.int(5, 12) * 10;
      const m = k * i * t;
      return {
        id: 'phy-media-electrolysis',
        topicId: 'phy-media',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-media'),
        difficulty: 1.5,
        title: 'Перший закон Фарадея для електролізу',
        questionText: `Електрохімічний еквівалент речовини k = ${k} мг/Кл, струм I = ${i} А, час t = ${t} с. Яка маса речовини виділиться (у мг)?`,
        promptLatex: `m = kIt = ${k} \\cdot ${i} \\cdot ${t} = ?\\;\\text{мг}`,
        answer: String(m),
        distractors: [String(k * i), String(m * 2), String(m + t)],
        explanation: `m = k · I · t = ${k} · ${i} · ${t} = ${m} мг.`,
      };
    },
  },

  // 28. phy-mag
  {
    id: 'phy-mag-ampere',
    topicId: 'phy-mag',
    subject: 'physics',
    build: (rng) => {
      const b = rng.pick([2, 3, 4]); // 0.1*b Тл -> wait keep clean ints or 0.5
      const i = rng.int(2, 8);
      const l = rng.int(2, 5);
      const f = b * i * l;
      return {
        id: 'phy-mag-ampere',
        topicId: 'phy-mag',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-mag'),
        difficulty: 1.4,
        title: 'Сила Ампера',
        questionText: `Провідник завдовжки ${l} м зі струмом ${i} А розміщено перпендикулярно до ліній магнітного поля з індукцією B = ${b} Тл. Знайдіть силу Ампера (у Н):`,
        promptLatex: `F_A = BIl\\sin 90^\\circ = ${b}\\cdot${i}\\cdot${l} = ?`,
        answer: String(f),
        distractors: [String(b * i), String(f + l), String(i * l)],
        explanation: `F_A = B · I · l · sin 90° = ${b} · ${i} · ${l} · 1 = ${f} Н.`,
      };
    },
  },

  // 29. phy-emw
  {
    id: 'phy-emw-transformer',
    topicId: 'phy-emw',
    subject: 'physics',
    build: (rng) => {
      const u1 = rng.pick([220, 240, 120]);
      const k = rng.pick([2, 4, 5, 10]);
      const n2 = rng.int(2, 6) * 20;
      const n1 = n2 * k;
      const u2 = u1 / k;
      return {
        id: 'phy-emw-transformer',
        topicId: 'phy-emw',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-emw'),
        difficulty: 1.5,
        title: 'Трансформатор',
        questionText: `Первинна обмотка має ${n1} витків під напругою ${u1} В, вторинна — ${n2} витків. Яка напруга на вторинній обмотці (у В)?`,
        promptLatex: `\\frac{U_1}{U_2} = \\frac{N_1}{N_2} \\implies U_2 = ?`,
        answer: String(u2),
        distractors: [String(u1 * k), String(u2 * 2), String(u1 - n2)],
        explanation: `U₂ = U₁ · N₂ / N₁ = ${u1} · ${n2} / ${n1} = ${u2} В.`,
      };
    },
  },

  // 30. phy-opt
  {
    id: 'phy-opt-lens',
    topicId: 'phy-opt',
    subject: 'physics',
    build: (rng) => {
      // 1/d + 1/f = 1/F with clean integers using (k*a, k*b) where a+b | a*b
      const pairs: Array<[number, number, number]> = [
        [30, 60, 20],
        [20, 20, 10],
        [15, 30, 10],
        [24, 40, 15],
        [30, 30, 15],
      ];
      const [d, f, bigF] = rng.pick(pairs);
      return {
        id: 'phy-opt-lens',
        topicId: 'phy-opt',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-opt'),
        difficulty: 1.7,
        title: 'Формула тонкої лінзи',
        questionText: `Предмет розташовано на відстані d = ${d} см від збиральної лінзи, а його дійсне зображення утворюється на відстані f = ${f} см. Знайдіть фокусну відстань F (у см):`,
        promptLatex: `\\frac{1}{F} = \\frac{1}{${d}} + \\frac{1}{${f}} \\implies F = ?`,
        answer: String(bigF),
        distractors: [String(d + f), String((d + f) / 2), String(Math.abs(f - d) || 5)],
        explanation: `1/F = 1/${d} + 1/${f} = 1/${bigF} ⇒ F = ${bigF} см.`,
      };
    },
  },

  // 31. phy-rel-q
  {
    id: 'phy-rel-q-decay',
    topicId: 'phy-rel-q',
    subject: 'physics',
    build: (rng) => {
      const tHalf = rng.int(2, 6);
      const steps = rng.int(2, 4);
      const t = tHalf * steps;
      const mult = Math.pow(2, steps);
      const n0 = rng.int(2, 6) * mult;
      const n = n0 / mult;
      return {
        id: 'phy-rel-q-decay',
        topicId: 'phy-rel-q',
        subject: 'physics',
        formulaId: firstFormulaInTopic('phy-rel-q'),
        difficulty: 1.6,
        title: 'Закон радіоактивного розпаду',
        questionText: `Період піврозпаду ізотопу T = ${tHalf} діб. Скільки з ${n0} млн ядер залишиться через t = ${t} діб (у млн)?`,
        promptLatex: `N = ${n0} \\cdot 2^{-${t}/${tHalf}} = ?`,
        answer: String(n),
        distractors: [String(n0 / steps), String(n * 2), String(Math.max(1, n - 1))],
        explanation: `Минуло ${t}/${tHalf} = ${steps} періоди піврозпаду: N = ${n0} / 2^${steps} = ${n} млн.`,
      };
    },
  },
];

export function specToGameTask(
  spec: ProblemSpec,
  rng: Rng,
  idx: number,
  timeLimitSec = 25,
): GameTask {
  if (spec.numericAnswer !== undefined) {
    return {
      id: `prob-${idx}-${spec.id}`,
      kind: 'terminal_ddos',
      formulaId: spec.formulaId,
      topicId: spec.topicId,
      subject: spec.subject,
      difficulty: spec.difficulty,
      title: spec.title,
      questionText: spec.questionText,
      numericPromptLatex: spec.promptLatex,
      expectedNumeric: spec.numericAnswer,
      explanation: spec.explanation,
      answerDisplayLatex: spec.promptLatex
        ? spec.promptLatex.replace(/\?/g, spec.numericAnswer)
        : undefined,
      timeLimitSec,
    };
  }

  return {
    id: `prob-${idx}-${spec.id}`,
    kind: 'tower_quiz',
    formulaId: spec.formulaId,
    topicId: spec.topicId,
    subject: spec.subject,
    difficulty: spec.difficulty,
    title: spec.title,
    questionText: spec.questionText,
    lhsLatex: spec.promptLatex,
    options: makeMcqOptions(
      rng,
      spec.answer,
      spec.distractors ?? [],
      Boolean(spec.isLatex),
      Number.isFinite(Number(spec.answer)) ? Number(spec.answer) : undefined,
    ),
    correctOptionId: 'correct',
    explanation: spec.explanation,
    answerDisplayLatex: spec.promptLatex
      ? spec.promptLatex.replace(/\?/g, spec.answer)
      : undefined,
    timeLimitSec,
  };
}

/** Generates `count` procedural calculation tasks filtered by selected core topics. */
export function generateProblemTasks(params: {
  topicIds: string[];
  seed: number;
  count?: number;
  difficulty?: ModeDifficulty;
}): GameTask[] {
  const { topicIds, seed, count = 12, difficulty = 'medium' } = params;
  const rng = createRng(seed);
  const topicSet = new Set(topicIds.length ? topicIds : CORE_TOPIC_IDS);
  const matching = PROBLEM_TEMPLATES.filter((t) => topicSet.has(t.topicId));
  const pool = matching.length > 0 ? matching : PROBLEM_TEMPLATES;
  const timeLimitSec = difficulty === 'easy' ? 30 : difficulty === 'hard' ? 16 : 24;

  const tasks: GameTask[] = [];
  for (let i = 0; i < count; i++) {
    // Cycle through shuffled pool orders so single-topic practice never repeats the same variation twice in a row
    const order = i % pool.length === 0 ? rng.shuffle(pool) : undefined;
    const tpl = order ? order[0] : rng.pick(pool);
    const spec = tpl.build(rng, difficulty);
    tasks.push(specToGameTask(spec, rng, i, timeLimitSec));
  }
  return tasks;
}
