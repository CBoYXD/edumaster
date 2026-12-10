"""Fixed, reviewed question bank for battles.

Battles are answered on the server, so the answer key lives here and never leaves the process: live
messages carry the prompt and opaque choice IDs only. The bank is curated (school formulas, math and physics)
and intentionally separate from the browser training catalog, so scoring does not depend on it.
"""

import random
from dataclasses import dataclass


@dataclass(frozen=True)
class Question:
    id: str
    stem: str
    options: tuple[str, str, str, str]
    correct: int  # index into `options`


BANK: tuple[Question, ...] = (
    Question('circle-area', 'Площа круга радіуса r', ('2πr', 'πr²', 'πd', 'r²'), 1),
    Question(
        'pythagoras',
        'Для прямокутного трикутника з катетами a, b і гіпотенузою c',
        ('a + b = c', 'a² + b² = c²', 'a·b = c²', 'a² − b² = c²'),
        1,
    ),
    Question('newton-2', 'Другий закон Ньютона', ('F = m·a', 'F = m/a', 'F = m·v', 'F = a/m'), 0),
    Question('ohm', 'Закон Ома для ділянки кола', ('I = U·R', 'U = I/R', 'I = U/R', 'R = I/U'), 2),
    Question('kinetic', 'Кінетична енергія тіла', ('mgh', 'mv', 'mv²/2', 'Fs'), 2),
    Question(
        'speed',
        'Швидкість рівномірного руху v через шлях s і час t',
        ('v = s·t', 'v = t/s', 'v = s/t', 'v = s + t'),
        2,
    ),
    Question('pressure', 'Тиск p через силу F і площу S', ('p = F·S', 'p = F/S', 'p = S/F', 'p = F − S'), 1),
    Question(
        'density', 'Густина ρ через масу m і об’єм V', ('ρ = m·V', 'ρ = V/m', 'ρ = m/V', 'ρ = m + V'), 2
    ),
    Question('potential', 'Потенціальна енергія тіла на висоті h', ('mv²/2', 'mgh', 'F·h', 'm·h²'), 1),
    Question(
        'work',
        'Робота A сталої сили F на шляху s (сила напрямлена вздовж руху)',
        ('A = F/s', 'A = F + s', 'A = F·s', 'A = F·s²'),
        2,
    ),
    Question(
        'power', 'Потужність P через роботу A і час t', ('P = A·t', 'P = A/t', 'P = t/A', 'P = A − t'), 1
    ),
    Question(
        'archimedes',
        'Сила Архімеда, що діє на занурене тіло',
        ('F = ρ·g·V', 'F = ρ/g·V', 'F = m·g', 'F = ρ·V²'),
        0,
    ),
    Question('hooke', 'Сила пружності за законом Гука', ('F = k·x', 'F = k/x', 'F = x²·k', 'F = k + x'), 0),
    Question(
        'coulomb',
        'Сила взаємодії двох точкових зарядів (закон Кулона)',
        ('F = k·q₁·q₂/r²', 'F = k·q₁·q₂·r²', 'F = k·q₁/q₂', 'F = q₁·q₂/r'),
        0,
    ),
    Question(
        'discriminant',
        'Дискримінант квадратного рівняння ax² + bx + c = 0',
        ('D = b² − 4ac', 'D = b − 4ac', 'D = b² + 4ac', 'D = 2a − b'),
        0,
    ),
    Question(
        'vieta',
        'Сума коренів x₁ + x₂ рівняння ax² + bx + c = 0',
        ('b/a', '−b/a', 'c/a', '−c/a'),
        1,
    ),
    Question(
        'arith-sum',
        'Сума перших n членів арифметичної прогресії',
        ('Sₙ = (a₁ + aₙ)·n/2', 'Sₙ = a₁·qⁿ', 'Sₙ = a₁ + n·d', 'Sₙ = n²'),
        0,
    ),
    Question('power-rule', 'Похідна степеневої функції xⁿ', ('n·xⁿ⁻¹', 'xⁿ⁻¹', 'n·xⁿ', '(xⁿ⁺¹)/(n + 1)'), 0),
    Question(
        'triangle-area',
        'Площа трикутника з основою a і висотою h',
        ('a·h', 'a·h/2', 'a + h', 'a²·h/2'),
        1,
    ),
    Question('sphere-volume', 'Об’єм кулі радіуса r', ('4πr²', '(4/3)πr³', 'πr²h', '2πr'), 1),
    Question(
        'momentum',
        'Імпульс p тіла масою m зі швидкістю v',
        ('p = m·v²', 'p = m + v', 'p = m·v', 'p = m/v'),
        2,
    ),
    Question(
        'ideal-gas',
        'Рівняння стану ідеального газу (Клапейрона–Менделєєва)',
        ('pV = νRT', 'p = ρgh', 'pV = Q', 'p/T = const·V'),
        0,
    ),
    Question(
        'law-of-sines',
        'Теорема синусів: a / sin A = …',
        ('b / sin B', 'b·sin B', 'sin B / b', 'b² / sin²B'),
        0,
    ),
    Question(
        'log-product',
        'Логарифм добутку: logₐ(x·y) = …',
        ('logₐx · logₐy', 'logₐx + logₐy', 'logₐx − logₐy', 'x·logₐy'),
        1,
    ),
    Question(
        'geometric-sum',
        'Сума нескінченної спадної геометричної прогресії при |q| < 1',
        ('S = a₁/(1 − q)', 'S = a₁·q', 'S = a₁ + q', 'S = (1 − q)/a₁'),
        0,
    ),
    Question(
        'free-fall-distance',
        'Шлях рівноприскореного руху з нульовою початковою швидкістю',
        ('s = a·t²/2', 's = a·t', 's = a/t²', 's = a²·t'),
        0,
    ),
    Question(
        'electric-power',
        'Потужність струму P через напругу U і опір R',
        ('P = U/R', 'P = U²/R', 'P = U·R²', 'P = R/U'),
        1,
    ),
    Question('circumference', 'Довжина кола радіуса r', ('πr²', '2πr', 'πd²', 'r/(2π)'), 1),
    Question(
        'heat',
        'Кількість теплоти, потрібна для нагрівання тіла',
        ('Q = c·m·ΔT', 'Q = m·ΔT/c', 'Q = c + m·ΔT', 'Q = m·g·h'),
        0,
    ),
    Question(
        'snell',
        'Закон заломлення світла (закон Снелліуса)',
        ('n₁·sin α = n₂·sin β', 'n₁·cos α = n₂·cos β', 'n₁/sin α = n₂/sin β', 'sin α = n·sin β'),
        0,
    ),
    Question(
        'double-angle',
        'Синус подвійного кута sin 2α',
        ('2·sin α·cos α', 'sin²α + cos²α', '2·sin α', 'sin α·cos α'),
        0,
    ),
    Question(
        'trig-identity',
        'Основна тригонометрична тотожність',
        ('sin²α + cos²α = 1', 'sin α + cos α = 1', 'tg α · ctg α = 0', 'sin α · cos α = 1'),
        0,
    ),
    Question('sin-derivative', 'Похідна функції sin x', ('cos x', '−cos x', 'sin x', 'tg x'), 0),
)

QUESTIONS_BY_ID: dict[str, Question] = {question.id: question for question in BANK}


def pick_questions(seed: int, count: int) -> tuple[Question, ...]:
    """The question order for one match: a deterministic sample of `count` distinct bank entries."""
    return tuple(random.Random(seed).sample(list(BANK), count))
