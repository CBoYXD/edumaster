import type { Subject } from '../types/curriculum';
import type { Rng } from './prng';

export interface MentalMathProblem {
  subject: Subject;
  topicId: string;
  difficulty: number;
  title: string;
  prompt: string;
  latex: string;
  answer: string;
  explanation: string;
}

export interface InterrogationCase {
  subject: Subject;
  topicId: string;
  difficulty: number;
  title: string;
  statement: string;
  formulaLatex: string;
  isLie: boolean;
  explanation: string;
}

export function normalizeNumericAnswer(raw: string): string {
  return raw.trim().replace(',', '.').replace(/\s+/g, '');
}

export function isNumericMatch(userRaw: string, expected: string): boolean {
  const u = normalizeNumericAnswer(userRaw);
  const e = normalizeNumericAnswer(expected);
  if (!u) return false;
  if (u === e) return true;
  const un = Number(u);
  const en = Number(e);
  if (!Number.isNaN(un) && !Number.isNaN(en)) {
    return Math.abs(un - en) < 1e-6;
  }
  return false;
}

export function generateMentalMath(rng: Rng, preferredSubject?: Subject): MentalMathProblem {
  const generators: Array<() => MentalMathProblem> = [
    // 1. Різниця квадратів (ФСМ)
    () => {
      const a = rng.int(11, 25);
      const b = rng.int(2, a - 2);
      const ans = (a - b) * (a + b);
      return {
        subject: 'math',
        topicId: 'alg-fsu',
        difficulty: 1.4,
        title: 'Різниця квадратів',
        prompt: 'Обчисліть усно за формулою скороченого множення:',
        latex: `${a}^2 - ${b}^2 = ?`,
        answer: String(ans),
        explanation: `(${a} − ${b})(${a} + ${b}) = ${a - b} · ${a + b} = ${ans}.`,
      };
    },
    // 2. Квадратне рівняння за Вієтом (сума або добуток)
    () => {
      const x1 = rng.int(-7, 9);
      const x2 = rng.int(-6, 9);
      const b = -(x1 + x2);
      const c = x1 * x2;
      const askSum = rng.next() > 0.5;
      const signB = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
      const signC = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
      return {
        subject: 'math',
        topicId: 'alg-quad',
        difficulty: 1.5,
        title: 'Теорема Вієта',
        prompt: askSum
          ? 'Знайдіть суму коренів рівняння x₁ + x₂:'
          : 'Знайдіть добуток коренів рівняння x₁ · x₂:',
        latex: `x^2 ${signB}x ${signC} = 0`,
        answer: String(askSum ? x1 + x2 : c),
        explanation: askSum
          ? `За теоремою Вієта x₁ + x₂ = −b = ${x1 + x2}.`
          : `За теоремою Вієта x₁ · x₂ = c = ${c}.`,
      };
    },
    // 3. Логарифм
    () => {
      const base = rng.pick([2, 3, 4, 5]);
      const exp = rng.int(2, base === 2 ? 6 : 4);
      const val = Math.pow(base, exp);
      return {
        subject: 'math',
        topicId: 'alg-log',
        difficulty: 1.4,
        title: 'Обчислення логарифма',
        prompt: 'Обчисліть значення логарифма:',
        latex: `\\log_{${base}} ${val} = ?`,
        answer: String(exp),
        explanation: `${base}^${exp} = ${val}, отже логарифм дорівнює ${exp}.`,
      };
    },
    // 4. Похідна в точці
    () => {
      const a = rng.int(2, 6);
      const b = rng.int(1, 9);
      const x0 = rng.int(1, 5);
      const ans = 2 * a * x0 + b;
      return {
        subject: 'math',
        topicId: 'alg-deriv',
        difficulty: 1.8,
        title: 'Похідна в точці',
        prompt: `Обчисліть значення похідної f'(${x0}):`,
        latex: `f(x) = ${a}x^2 + ${b}x - 7`,
        answer: String(ans),
        explanation: `f'(x) = ${2 * a}x + ${b} ⇒ f'(${x0}) = ${2 * a}·${x0} + ${b} = ${ans}.`,
      };
    },
    // 5. Скалярний добуток векторів
    () => {
      const x1 = rng.int(-5, 7);
      const y1 = rng.int(-5, 7);
      const x2 = rng.int(-5, 7);
      const y2 = rng.int(-5, 7);
      const ans = x1 * x2 + y1 * y2;
      return {
        subject: 'math',
        topicId: 'geo-vec',
        difficulty: 1.5,
        title: 'Скалярний добуток векторів',
        prompt: 'Знайдіть скалярний добуток векторів a · b:',
        latex: `\\vec{a}(${x1};\\; ${y1}), \\quad \\vec{b}(${x2};\\; ${y2})`,
        answer: String(ans),
        explanation: `a · b = (${x1})·(${x2}) + (${y1})·(${y2}) = ${x1 * x2} + ${y1 * y2} = ${ans}.`,
      };
    },
    // 6. Площа трикутника або трапеції
    () => {
      const a = rng.int(4, 16) * 2;
      const h = rng.int(3, 12);
      const ans = (a * h) / 2;
      return {
        subject: 'math',
        topicId: 'geo-tri',
        difficulty: 1.2,
        title: 'Площа трикутника',
        prompt: `Знайдіть площу трикутника з основою a = ${a} см і висотою h = ${h} см:`,
        latex: `S = \\frac{1}{2} \\cdot ${a} \\cdot ${h} = ?`,
        answer: String(ans),
        explanation: `S = ½ · ${a} · ${h} = ${ans} см².`,
      };
    },
    // 7. Закон Ома (Фізика)
    () => {
      const I = rng.int(2, 12);
      const R = rng.int(3, 15);
      const U = I * R;
      return {
        subject: 'physics',
        topicId: 'phy-dc',
        difficulty: 1.2,
        title: 'Закон Ома для ділянки кола',
        prompt: `Напруга на резисторі U = ${U} В, опір R = ${R} Ом. Знайдіть силу струму I (в А):`,
        latex: `I = \\frac{${U}}{${R}} = ?`,
        answer: String(I),
        explanation: `За законом Ома I = U / R = ${U} / ${R} = ${I} А.`,
      };
    },
    // 8. Другий закон Ньютона (Фізика)
    () => {
      const m = rng.int(2, 14);
      const a = rng.int(2, 9);
      const F = m * a;
      return {
        subject: 'physics',
        topicId: 'phy-dyn',
        difficulty: 1.2,
        title: 'Другий закон Ньютона',
        prompt: `Тіло масою m = ${m} кг рухається з прискоренням a = ${a} м/с². Знайдіть силу F (в Н):`,
        latex: `F = ${m} \\cdot ${a} = ?`,
        answer: String(F),
        explanation: `F = m · a = ${m} · ${a} = ${F} Н.`,
      };
    },
    // 9. Кінетична енергія (Фізика)
    () => {
      const m = rng.int(2, 10) * 2;
      const v = rng.int(2, 9);
      const Ek = (m * v * v) / 2;
      return {
        subject: 'physics',
        topicId: 'phy-cons',
        difficulty: 1.5,
        title: 'Кінетична енергія',
        prompt: `Тіло масою m = ${m} кг має швидкість v = ${v} м/с. Знайдіть E_к (у Дж):`,
        latex: `E_{\\text{к}} = \\frac{${m} \\cdot ${v}^2}{2} = ?`,
        answer: String(Ek),
        explanation: `E_к = (${m} · ${v * v}) / 2 = ${Ek} Дж.`,
      };
    },
    // 10. Рівномірний рух (Фізика)
    () => {
      const v = rng.int(4, 25);
      const t = rng.int(3, 12);
      const s = v * t;
      return {
        subject: 'physics',
        topicId: 'phy-kin',
        difficulty: 1.1,
        title: 'Кінематика: шлях',
        prompt: `Тіло рухається рівномірно зі швидкістю ${v} м/с протягом ${t} с. Знайдіть шлях s (у м):`,
        latex: `s = ${v} \\cdot ${t} = ?`,
        answer: String(s),
        explanation: `s = v · t = ${v} · ${t} = ${s} м.`,
      };
    },
    // 11. Відсотки (7–9 кл.)
    () => {
      const p = rng.pick([10, 15, 20, 25, 30, 40, 50]);
      const base = rng.int(2, 16) * 20;
      const ans = (base * p) / 100;
      return {
        subject: 'math',
        topicId: 'alg-fsu',
        difficulty: 1.1,
        title: 'Швидкі відсотки',
        prompt: `Знайдіть ${p}% від числа ${base}:`,
        latex: `${p}\\% \\text{ від } ${base} = ?`,
        answer: String(ans),
        explanation: `${base} · ${p} / 100 = ${ans}.`,
      };
    },
    // 12. Момент сили / Потужність
    () => {
      const U = rng.int(5, 24);
      const I = rng.int(2, 8);
      const P = U * I;
      return {
        subject: 'physics',
        topicId: 'phy-dc',
        difficulty: 1.3,
        title: 'Потужність струму',
        prompt: `Напруга U = ${U} В, струм I = ${I} А. Знайдіть потужність P (у Вт):`,
        latex: `P = ${U} \\cdot ${I} = ?`,
        answer: String(P),
        explanation: `P = U · I = ${U} · ${I} = ${P} Вт.`,
      };
    },
  ];

  const pool = preferredSubject
    ? generators.filter((_, idx) => {
        const isMath = idx <= 5 || idx === 10;
        return preferredSubject === 'math' ? isMath : !isMath;
      })
    : generators;

  return rng.pick(pool)();
}

export function generateInterrogationCase(rng: Rng, preferredSubject?: Subject): InterrogationCase {
  const isLie = rng.next() > 0.45;
  const templates: Array<() => InterrogationCase> = [
    () => {
      const v = rng.int(10, 25);
      const t = rng.int(3, 8);
      const trueS = v * t;
      const claimedS = isLie ? trueS + rng.pick([-15, 15, 25, -20]) : trueS;
      return {
        subject: 'physics',
        topicId: 'phy-kin',
        difficulty: 1.4,
        title: 'Свідчення водія',
        statement: `«Я їхав рівномірно зі швидкістю ${v} м/с рівно ${t} секунд і проїхав ${claimedS} метрів!»`,
        formulaLatex: `s = v \\cdot t = ${v} \\cdot ${t}`,
        isLie,
        explanation: isLie
          ? `Брехня! ${v} · ${t} = ${trueS} м, а підозрюваний назвав ${claimedS} м.`
          : `Правда: ${v} · ${t} = ${trueS} м — цифри збігаються.`,
      };
    },
    () => {
      const m = rng.int(2, 8) * 2;
      const v = rng.int(3, 8);
      const trueE = (m * v * v) / 2;
      const claimedE = isLie ? m * v * v : trueE; // common mistake: forgetting /2
      return {
        subject: 'physics',
        topicId: 'phy-cons',
        difficulty: 1.6,
        title: 'Протокол експертизи удару',
        statement: `«Дрон масою ${m} кг летів зі швидкістю ${v} м/с, отже його кінетична енергія становила ${claimedE} Дж.»`,
        formulaLatex: `E_{\\text{к}} = \\frac{m v^2}{2}`,
        isLie,
        explanation: isLie
          ? `Брехня! Забуто ділення на 2: (${m} · ${v}²) / 2 = ${trueE} Дж, а не ${claimedE} Дж.`
          : `Правда: (${m} · ${v}²) / 2 = ${trueE} Дж.`,
      };
    },
    () => {
      const U = rng.int(6, 15) * 4;
      const R = rng.pick([2, 4, 6, 8]);
      const trueI = U / R;
      const claimedI = isLie ? trueI + rng.pick([2, -2, 4]) : trueI;
      return {
        subject: 'physics',
        topicId: 'phy-dc',
        difficulty: 1.4,
        title: 'Звіт електрика',
        statement: `«При напрузі ${U} В на опорі ${R} Ом амперметр показав рівно ${claimedI} А.»`,
        formulaLatex: `I = \\frac{U}{R} = \\frac{${U}}{${R}}`,
        isLie,
        explanation: isLie
          ? `Брехня! За законом Ома I = ${U} / ${R} = ${trueI} А, а не ${claimedI} А.`
          : `Правда: ${U} / ${R} = ${trueI} А.`,
      };
    },
    () => {
      const a = rng.int(4, 12);
      const h = rng.int(3, 10) * 2;
      const trueS = (a * h) / 2;
      const claimedS = isLie ? a * h : trueS;
      return {
        subject: 'math',
        topicId: 'geo-tri',
        difficulty: 1.3,
        title: 'Акт обміру ділянки',
        statement: `«Трикутна ділянка має основу ${a} м і висоту ${h} м, тож її площа дорівнює ${claimedS} м².»`,
        formulaLatex: `S = \\frac{1}{2} a h`,
        isLie,
        explanation: isLie
          ? `Брехня! Площа трикутника — половина добутку: ½ · ${a} · ${h} = ${trueS} м², а не ${claimedS} м².`
          : `Правда: ½ · ${a} · ${h} = ${trueS} м².`,
      };
    },
    () => {
      const r = rng.int(2, 6);
      const trueFactor = r * r;
      const claimedFactor = isLie ? r : trueFactor;
      return {
        subject: 'math',
        topicId: 'geo-circ',
        difficulty: 1.4,
        title: 'Заява архітектора',
        statement: `«Ми збільшили радіус круглого фонтану в ${r} разів, тому площа дзеркала води зросла в ${claimedFactor} разів.»`,
        formulaLatex: `S = \\pi R^2`,
        isLie,
        explanation: isLie
          ? `Брехня! Площа пропорційна R², тому зростає у ${r}² = ${trueFactor} разів, а не в ${claimedFactor}.`
          : `Правда: при зростанні радіуса в ${r} разів площа зростає в ${trueFactor} разів.`,
      };
    },
    () => {
      const a = rng.int(3, 9);
      const b = rng.int(2, 7);
      const trueVal = a * a + 2 * a * b + b * b;
      const claimedVal = isLie ? a * a + b * b : trueVal;
      return {
        subject: 'math',
        topicId: 'alg-fsu',
        difficulty: 1.4,
        title: 'Бухгалтерська перевірка',
        statement: `«Я порахував (${a} + ${b})² і записав у відомість результат ${claimedVal}.»`,
        formulaLatex: `(a + b)^2 = a^2 + 2ab + b^2`,
        isLie,
        explanation: isLie
          ? `Брехня! Пропущено подвоєний добуток 2ab: (${a} + ${b})² = ${trueVal}, а не ${claimedVal}.`
          : `Правда: (${a} + ${b})² = ${trueVal}.`,
      };
    },
  ];

  const pool = preferredSubject
    ? templates.filter((_, idx) => (preferredSubject === 'physics' ? idx <= 2 : idx >= 3))
    : templates;

  return rng.pick(pool)();
}
