"""Fixed, reviewed question bank for duels and 2v2 matches.

Battles are answered on the server, so the answer key lives here and never leaves the process: live
messages carry the prompt and opaque choice IDs only. Every topic (`algebra`, `geometry`, `mechanics`,
`thermo_electro`) has at least 12 distinct questions so topic-scoped 8-round duels always have rich variety.
"""

import random
from dataclasses import dataclass


@dataclass(frozen=True)
class Question:
    id: str
    stem: str
    options: tuple[str, str, str, str]
    correct: int  # index into `options`
    subject: str = 'math'  # 'math' | 'physics'
    topic: str = 'algebra'  # 'algebra' | 'geometry' | 'mechanics' | 'thermo_electro'
    difficulty: int = 2  # 1=easy, 2=medium, 3=hard


BANK: tuple[Question, ...] = (
    # ---- ALGEBRA (14 questions) -----------------------------------------------
    Question(
        'discriminant',
        'Дискримінант квадратного рівняння ax² + bx + c = 0',
        ('D = b² − 4ac', 'D = b − 4ac', 'D = b² + 4ac', 'D = 2a − b'),
        0,
        'math',
        'algebra',
        1,
    ),
    Question(
        'vieta',
        'Сума коренів x₁ + x₂ рівняння ax² + bx + c = 0 (D ≥ 0)',
        ('b/a', '−b/a', 'c/a', '−c/a'),
        1,
        'math',
        'algebra',
        1,
    ),
    Question(
        'vieta-prod',
        'Добуток коренів x₁ · x₂ рівняння ax² + bx + c = 0 (D ≥ 0)',
        ('c/a', '−c/a', 'b/a', '−b/a'),
        0,
        'math',
        'algebra',
        1,
    ),
    Question(
        'diff-squares',
        'Формула різниці квадратів a² − b²',
        ('(a − b)²', '(a − b)(a + b)', 'a² − 2ab + b²', '(a + b)²'),
        1,
        'math',
        'algebra',
        1,
    ),
    Question(
        'sum-cubes',
        'Формула суми кубів a³ + b³',
        ('(a + b)(a² − ab + b²)', '(a + b)(a² + ab + b²)', '(a − b)(a² + ab + b²)', '(a + b)³ − 3ab'),
        0,
        'math',
        'algebra',
        2,
    ),
    Question(
        'arith-nth',
        'n-й член арифметичної прогресії aₙ через a₁ і різницю d',
        ('a₁ + n·d', 'a₁ + (n − 1)·d', 'a₁·dⁿ⁻¹', '(a₁ + d)·n'),
        1,
        'math',
        'algebra',
        1,
    ),
    Question(
        'arith-sum',
        'Сума перших n членів арифметичної прогресії',
        ('Sₙ = (a₁ + aₙ)·n/2', 'Sₙ = a₁·qⁿ', 'Sₙ = a₁ + n·d', 'Sₙ = n²'),
        0,
        'math',
        'algebra',
        2,
    ),
    Question(
        'geometric-sum',
        'Сума нескінченної спадної геометричної прогресії при |q| < 1',
        ('S = a₁/(1 − q)', 'S = a₁·q', 'S = a₁ + q', 'S = (1 − q)/a₁'),
        0,
        'math',
        'algebra',
        2,
    ),
    Question(
        'log-product',
        'Логарифм добутку при a > 0, a ≠ 1, x > 0, y > 0: logₐ(x·y) = …',
        ('logₐx · logₐy', 'logₐx + logₐy', 'logₐx − logₐy', 'x·logₐy'),
        1,
        'math',
        'algebra',
        2,
    ),
    Question(
        'log-base-change',
        'Формула переходу до нової основи c (a, c > 0; a, c ≠ 1; b > 0): logₐb = …',
        ('log_c(b) / log_c(a)', 'log_c(a) / log_c(b)', 'log_c(b) − log_c(a)', 'log_c(a·b)'),
        0,
        'math',
        'algebra',
        3,
    ),
    Question(
        'power-rule',
        'Похідна степеневої функції xⁿ',
        ('n·xⁿ⁻¹', 'xⁿ⁻¹', 'n·xⁿ', '(xⁿ⁺¹)/(n + 1)'),
        0,
        'math',
        'algebra',
        2,
    ),
    Question(
        'sin-derivative',
        'Похідна функції sin x',
        ('cos x', '−cos x', 'sin x', 'tg x'),
        0,
        'math',
        'algebra',
        2,
    ),
    Question(
        'exp-derivative',
        'Похідна показникової функції aˣ (a > 0)',
        ('aˣ · ln a', 'x · aˣ⁻¹', 'aˣ / ln a', 'eˣ · a'),
        0,
        'math',
        'algebra',
        3,
    ),
    Question(
        'parabola-vertex',
        'Абсциса вершини параболи y = ax² + bx + c (a ≠ 0)',
        ('−b/(2a)', 'b/(2a)', '−b/a', '−D/(4a)'),
        0,
        'math',
        'algebra',
        2,
    ),

    # ---- GEOMETRY & TRIGONOMETRY (14 questions) -------------------------------
    Question(
        'circle-area',
        'Площа круга радіуса r',
        ('2πr', 'πr²', 'πd', 'r²'),
        1,
        'math',
        'geometry',
        1,
    ),
    Question(
        'circumference',
        'Довжина кола радіуса r',
        ('πr²', '2πr', 'πd²', 'r/(2π)'),
        1,
        'math',
        'geometry',
        1,
    ),
    Question(
        'pythagoras',
        'Для прямокутного трикутника з катетами a, b і гіпотенузою c',
        ('a + b = c', 'a² + b² = c²', 'a·b = c²', 'a² − b² = c²'),
        1,
        'math',
        'geometry',
        1,
    ),
    Question(
        'triangle-area',
        'Площа трикутника з основою a і висотою h',
        ('a·h', 'a·h/2', 'a + h', 'a²·h/2'),
        1,
        'math',
        'geometry',
        1,
    ),
    Question(
        'triangle-sine-area',
        'Площа трикутника зі сторонами a, b і кутом γ між ними',
        ('(1/2)·a·b·sin γ', 'a·b·sin γ', '(1/2)·a·b·cos γ', 'a·b·tg γ'),
        0,
        'math',
        'geometry',
        2,
    ),
    Question(
        'law-of-sines',
        'Теорема синусів: a / sin A = …',
        ('b / sin B', 'b·sin B', 'sin B / b', 'b² / sin²B'),
        0,
        'math',
        'geometry',
        2,
    ),
    Question(
        'law-of-cosines',
        'Теорема косинусів для сторони c трикутника зі сторонами a, b і кутом γ',
        (
            'c² = a² + b² − 2ab·cos γ',
            'c² = a² + b² + 2ab·cos γ',
            'c² = a² − b² − 2ab·sin γ',
            'c = a + b − ab·cos γ',
        ),
        0,
        'math',
        'geometry',
        2,
    ),
    Question(
        'trapezoid-area',
        'Площа трапеції з основами a, b і висотою h',
        ('((a + b)/2)·h', '(a + b)·h', 'a·b·h/2', '(a − b)·h/2'),
        0,
        'math',
        'geometry',
        1,
    ),
    Question(
        'trig-identity',
        'Основна тригонометрична тотожність',
        ('sin²α + cos²α = 1', 'sin α + cos α = 1', 'tg α · ctg α = 0', 'sin α · cos α = 1'),
        0,
        'math',
        'geometry',
        1,
    ),
    Question(
        'double-angle',
        'Синус подвійного кута sin 2α',
        ('2·sin α·cos α', 'sin²α + cos²α', '2·sin α', 'sin α·cos α'),
        0,
        'math',
        'geometry',
        2,
    ),
    Question(
        'cos-double',
        'Косинус подвійного кута cos 2α',
        ('cos²α − sin²α', 'cos²α + sin²α', '2·cos α·sin α', '1 − cos²α'),
        0,
        'math',
        'geometry',
        3,
    ),
    Question(
        'sphere-volume',
        'Об’єм кулі радіуса r',
        ('4πr²', '(4/3)πr³', 'πr²h', '2πr'),
        1,
        'math',
        'geometry',
        2,
    ),
    Question(
        'sphere-area',
        'Площа поверхні сфери радіуса r',
        ('4πr²', '2πr²', '(4/3)πr³', 'πr²'),
        0,
        'math',
        'geometry',
        2,
    ),
    Question(
        'cone-volume',
        'Об’єм конуса з радіусом основи r і висотою h',
        ('(1/3)πr²h', 'πr²h', '(2/3)πr²h', '(1/2)πr²h'),
        0,
        'math',
        'geometry',
        3,
    ),

    # ---- MECHANICS (14 questions) ---------------------------------------------
    Question(
        'speed',
        'Швидкість рівномірного руху v через шлях s і час t',
        ('v = s·t', 'v = t/s', 'v = s/t', 'v = s + t'),
        2,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'free-fall-distance',
        'Шлях рівноприскореного руху з нульовою початковою швидкістю',
        ('s = a·t²/2', 's = a·t', 's = a/t²', 's = a²·t'),
        0,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'newton-2',
        'Другий закон Ньютона',
        ('F = m·a', 'F = m/a', 'F = m·v', 'F = a/m'),
        0,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'density',
        'Густина ρ через масу m і об’єм V',
        ('ρ = m·V', 'ρ = V/m', 'ρ = m/V', 'ρ = m + V'),
        2,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'pressure',
        'Тиск p через силу F і площу S',
        ('p = F·S', 'p = F/S', 'p = S/F', 'p = F − S'),
        1,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'archimedes',
        'Сила Архімеда, що діє на занурене тіло',
        ('F = ρ·g·V', 'F = ρ/g·V', 'F = m·g', 'F = ρ·V²'),
        0,
        'physics',
        'mechanics',
        2,
    ),
    Question(
        'hooke',
        'Сила пружності за законом Гука (модуль)',
        ('F = k·x', 'F = k/x', 'F = x²·k', 'F = k + x'),
        0,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'momentum',
        'Імпульс p тіла масою m зі швидкістю v',
        ('p = m·v²', 'p = m + v', 'p = m·v', 'p = m/v'),
        2,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'kinetic',
        'Кінетична енергія тіла',
        ('mgh', 'mv', 'mv²/2', 'Fs'),
        2,
        'physics',
        'mechanics',
        2,
    ),
    Question(
        'potential',
        'Потенціальна енергія тіла на висоті h',
        ('mv²/2', 'mgh', 'F·h', 'm·h²'),
        1,
        'physics',
        'mechanics',
        1,
    ),
    Question(
        'work',
        'Робота A сталої сили F на шляху s (сила напрямлена вздовж руху)',
        ('A = F/s', 'A = F + s', 'A = F·s', 'A = F·s²'),
        2,
        'physics',
        'mechanics',
        2,
    ),
    Question(
        'power',
        'Потужність P через роботу A і час t',
        ('P = A·t', 'P = A/t', 'P = t/A', 'P = A − t'),
        1,
        'physics',
        'mechanics',
        2,
    ),
    Question(
        'centripetal',
        'Доцентрове прискорення a_ц при русі по колу радіуса R зі швидкістю v',
        ('v²/R', 'v·R', 'v/R²', 'v²·R'),
        0,
        'physics',
        'mechanics',
        3,
    ),
    Question(
        'spring-period',
        'Період коливань пружинного маятника масою m і жорсткістю k',
        ('2π√(m/k)', '2π√(k/m)', '2π·m/k', '√(m·k)'),
        0,
        'physics',
        'mechanics',
        3,
    ),

    # ---- THERMODYNAMICS, ELECTRICITY & OPTICS (14 questions) ----------------
    Question(
        'ideal-gas',
        'Рівняння стану ідеального газу (Клапейрона–Менделєєва)',
        ('pV = νRT', 'p = ρgh', 'pV = Q', 'p/T = const·V'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'heat',
        'Кількість теплоти, потрібна для нагрівання тіла',
        ('Q = c·m·ΔT', 'Q = m·ΔT/c', 'Q = c + m·ΔT', 'Q = m·g·h'),
        0,
        'physics',
        'thermo_electro',
        1,
    ),
    Question(
        'vaporization',
        'Кількість теплоти пароутворення при сталій температурі кипіння',
        ('Q = r·m', 'Q = λ·m²', 'Q = c·m', 'Q = r/m'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'carnot-eff',
        'Максимальний ККД ідеальної теплової машини Карно',
        ('(T₁ − T₂)/T₁', '(T₁ + T₂)/T₁', 'T₂/T₁', '(T₁ − T₂)/T₂'),
        0,
        'physics',
        'thermo_electro',
        3,
    ),
    Question(
        'coulomb',
        'Сила взаємодії двох точкових зарядів (закон Кулона)',
        ('F = k·|q₁·q₂|/r²', 'F = k·|q₁·q₂|·r²', 'F = k·q₁/q₂', 'F = q₁·q₂/r'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'ohm',
        'Закон Ома для ділянки кола',
        ('I = U·R', 'U = I/R', 'I = U/R', 'R = I/U'),
        2,
        'physics',
        'thermo_electro',
        1,
    ),
    Question(
        'electric-power',
        'Потужність струму P через напругу U і опір R',
        ('P = U/R', 'P = U²/R', 'P = U·R²', 'P = R/U'),
        1,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'joule-lenz',
        'Кількість теплоти, що виділяється у провіднику за законом Джоуля–Ленца',
        ('Q = I²·R·t', 'Q = I·R·t', 'Q = I²·R/t', 'Q = U·R·t'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'capacitor-energy',
        'Енергія зарядженого конденсатора ємністю C при напрузі U',
        ('CU²/2', 'CU/2', 'CU²', 'C²U/2'),
        0,
        'physics',
        'thermo_electro',
        3,
    ),
    Question(
        'lorentz-force',
        'Модуль сили Лоренца, що діє на заряд q, який рухається зі швидкістю v під кутом α до B',
        ('q·v·B·sin α', 'q·v·B·cos α', 'q·B/v', 'q·v/B'),
        0,
        'physics',
        'thermo_electro',
        3,
    ),
    Question(
        'snell',
        'Закон заломлення світла (закон Снелліуса)',
        ('n₁·sin α = n₂·sin β', 'n₁·cos α = n₂·cos β', 'n₁/sin α = n₂/sin β', 'sin α = n·sin β'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'thin-lens',
        (
            'Формула тонкої збиральної лінзи '
            '(F — фокусна відстань, d і f — відстані до предмета та зображення)'
        ),
        ('1/F = 1/d + 1/f', 'F = d + f', '1/F = d/f', '1/F = 1/d − f'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'photon-energy',
        'Енергія фотона з частотою ν (h — стала Планка)',
        ('E = h·ν', 'E = h/ν', 'E = h·ν²', 'E = ν/h'),
        0,
        'physics',
        'thermo_electro',
        2,
    ),
    Question(
        'thomson-period',
        'Період електромагнітних коливань у контурі (формула Томсона)',
        ('T = 2π√(LC)', 'T = 2π√(L/C)', 'T = 2π·LC', 'T = √(LC)/2π'),
        0,
        'physics',
        'thermo_electro',
        3,
    ),
)

QUESTIONS_BY_ID: dict[str, Question] = {question.id: question for question in BANK}


def _filter_by_topic(topic: str) -> list[Question]:
    if topic == 'all':
        return list(BANK)
    if topic in ('math', 'physics'):
        return [q for q in BANK if q.subject == topic]
    filtered = [q for q in BANK if q.topic == topic]
    return filtered if filtered else list(BANK)


def pick_questions(
    seed: int,
    count: int,
    topic: str = 'all',
    difficulty: str = 'medium',
) -> tuple[Question, ...]:
    """Deterministic sample of `count` distinct bank entries matching topic and difficulty preference."""
    pool = _filter_by_topic(topic)
    rng = random.Random(seed)

    if difficulty == 'easy':
        preferred = [q for q in pool if q.difficulty <= 2]
        rest = [q for q in pool if q.difficulty > 2]
    elif difficulty == 'hard':
        preferred = [q for q in pool if q.difficulty >= 2]
        rest = [q for q in pool if q.difficulty < 2]
    else:
        preferred = list(pool)
        rest = []

    if len(preferred) >= count:
        return tuple(rng.sample(preferred, count))

    picked = list(preferred)
    rng.shuffle(picked)
    remainder = rng.sample(rest, min(len(rest), count - len(picked)))
    picked.extend(remainder)
    return tuple(picked[:count])
