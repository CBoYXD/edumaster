"""Procedural problem generator for 1v1 online duels.

Generates fresh numerical & applied calculation problems parameterized by `(seed, topic, difficulty)`
while preserving the exact `Question` contract expected by `service.py` and the WebSocket protocol.
"""

from __future__ import annotations

import math
import random
from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class DuelQuestion:
    id: str
    stem: str
    options: tuple[str, str, str, str]
    correct: int
    subject: str
    topic: str
    difficulty: int


TemplateBuilder = Callable[[random.Random, str], tuple[str, str, list[str], int]]


@dataclass(frozen=True)
class _Template:
    key: str
    subject: str
    topic: str
    builder: TemplateBuilder


def _unique_options(
    rng: random.Random,
    correct_label: str,
    candidates: list[str],
    fallback_num: int | float | None = None,
) -> tuple[tuple[str, str, str, str], int]:
    wrongs: list[str] = []
    seen = {correct_label.strip()}
    for cand in candidates:
        c = cand.strip()
        if not c or c in seen:
            continue
        seen.add(c)
        wrongs.append(c)
        if len(wrongs) == 3:
            break

    base = fallback_num
    if base is None:
        try:
            base = int(correct_label)
        except ValueError:
            base = 10

    offsets = [1, -1, 2, -2, 3, -3, 4, 5, 6, 8, 10]
    rng.shuffle(offsets)
    for off in offsets:
        if len(wrongs) == 3:
            break
        val = base + off
        c = str(int(val)) if isinstance(base, int) or float(val).is_integer() else f'{val:.1f}'
        if c not in seen:
            seen.add(c)
            wrongs.append(c)

    suffix = 1
    while len(wrongs) < 3:
        c = f'{correct_label} #{suffix}'
        suffix += 1
        if c not in seen:
            seen.add(c)
            wrongs.append(c)

    items = [correct_label, *wrongs[:3]]
    rng.shuffle(items)
    return (items[0], items[1], items[2], items[3]), items.index(correct_label)


# ---- ALGEBRA TEMPLATES -------------------------------------------------------


def _alg_discriminant(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    a = 1 if difficulty == 'easy' else rng.randint(1, 3)
    b = rng.randint(3, 9) * rng.choice([-1, 1])
    c = rng.randint(-6, 6)
    if c == 0:
        c = 2
    d = b * b - 4 * a * c
    sign_b = f'+ {b}' if b >= 0 else f'− {abs(b)}'
    sign_c = f'+ {c}' if c >= 0 else f'− {abs(c)}'
    coef_a = '' if a == 1 else str(a)
    stem = f'Знайдіть дискримінант квадратного рівняння {coef_a}x² {sign_b}x {sign_c} = 0'
    return stem, str(d), [str(b * b + 4 * a * c), str(b - 4 * a * c), str(d + 4)], 1


def _alg_vieta(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    lim = 6 if difficulty == 'easy' else 10
    x1 = rng.randint(-lim, lim)
    x2 = rng.randint(-lim, lim)
    b = -(x1 + x2)
    c = x1 * x2
    ask_sum = rng.random() > 0.45
    sign_b = f'+ {b}' if b >= 0 else f'− {abs(b)}'
    sign_c = f'+ {c}' if c >= 0 else f'− {abs(c)}'
    ans = x1 + x2 if ask_sum else c
    kind = 'суму коренів x₁ + x₂' if ask_sum else 'добуток коренів x₁ · x₂'
    stem = f'Знайдіть {kind} рівняння x² {sign_b}x {sign_c} = 0'
    other = c if ask_sum else x1 + x2
    return stem, str(ans), [str(-ans), str(other), str(ans + 2)], 1


def _alg_diff_squares(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    a = rng.randint(11, 20 if difficulty == 'easy' else 32)
    b = rng.randint(2, a - 2)
    ans = (a - b) * (a + b)
    stem = f'Обчисліть за формулою скороченого множення: {a}² − {b}²'
    return stem, str(ans), [str((a - b) ** 2), str(a * a + b * b), str(2 * (a - b))], 1


def _alg_arith_nth(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    a1 = rng.randint(-4, 12)
    d = rng.randint(2, 7)
    n = rng.randint(6, 12 if difficulty == 'easy' else 18)
    an = a1 + (n - 1) * d
    stem = f'Арифметична прогресія: a₁ = {a1}, d = {d}. Знайдіть {n}-й член aₙ'
    return stem, str(an), [str(a1 + n * d), str(a1 + (n - 2) * d), str(an + d)], 2


def _alg_arith_sum(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    a1 = rng.randint(2, 10)
    d = rng.randint(2, 6) * 2
    n = rng.randint(4, 9)
    an = a1 + (n - 1) * d
    s_n = (a1 + an) * n // 2
    stem = f'Арифметична прогресія: a₁ = {a1}, aₙ = {an}, кількість членів n = {n}. Знайдіть суму Sₙ'
    return stem, str(s_n), [str((a1 + an) * n), str(s_n + n), str(a1 * n)], 2


def _alg_geom_sum(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    denom = rng.choice([2, 3, 4])
    k = rng.randint(2, 9)
    b1 = k * (denom - 1)
    total = k * denom
    stem = f'Нескінченно спадна геометрична прогресія: b₁ = {b1}, q = 1/{denom}. Знайдіть суму S'
    return stem, str(total), [str(b1 * denom), str(total + denom), str(b1)], 2


def _alg_log(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    base = rng.choice([2, 3, 5] if difficulty == 'easy' else [2, 3, 4, 5, 6])
    exp = rng.randint(2, 5 if base == 2 else 4)
    val = base**exp
    stem = f'Обчисліть значення логарифма: log_{base}({val})'
    return stem, str(exp), [str(exp + 1), str(max(1, exp - 1)), str(val // base)], 2


def _alg_derivative(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    a = rng.randint(2, 6)
    b = rng.randint(1, 9)
    c = rng.randint(1, 9)
    x0 = rng.randint(1, 4 if difficulty == 'easy' else 6)
    ans = 2 * a * x0 + b
    stem = f'Знайдіть значення похідної f′({x0}) для функції f(x) = {a}x² + {b}x − {c}'
    return stem, str(ans), [str(a * x0 + b), str(2 * a * x0), str(a * x0 * x0 + b * x0)], 3


def _alg_combinations(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    n = rng.randint(5, 8 if difficulty == 'easy' else 10)
    k = rng.choice([2, 3])
    ans = math.comb(n, k)
    stem = f'Скількома способами можна обрати {k} гравці з {n} кандидатів (Cₙᵏ)?'
    return stem, str(ans), [str(n * (n - 1)), str(n * k), str(ans + n)], 3


# ---- GEOMETRY TEMPLATES ------------------------------------------------------


_TRIPLES = ((3, 4, 5), (5, 12, 13), (6, 8, 10), (8, 15, 17), (9, 12, 15), (7, 24, 25))


def _geo_pythagoras(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    a, b, c = rng.choice(_TRIPLES[:3] if difficulty == 'easy' else _TRIPLES)
    if rng.random() > 0.45:
        stem = f'Катети прямокутного трикутника дорівнюють {a} см і {b} см. Знайдіть гіпотенузу (у см)'
        return stem, str(c), [str(a + b), str(c + 2), str(max(1, c - 2))], 1
    stem = f'Гіпотенуза прямокутного трикутника {c} см, один із катетів {a} см. Знайдіть другий катет (у см)'
    return stem, str(b), [str(c - a), str(b + 2), str(max(1, b - 2))], 1


def _geo_triangle_area(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    a = rng.randint(4, 15) * 2
    h = rng.randint(3, 12)
    s = a * h // 2
    stem = f'Основа трикутника a = {a} см, висота h = {h} см. Знайдіть площу трикутника (у см²)'
    return stem, str(s), [str(a * h), str(s + h), str(a + h)], 1


def _geo_trapezoid(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    a = rng.randint(4, 12)
    b = a + rng.randint(2, 8) * 2
    h = rng.randint(3, 10)
    s = ((a + b) // 2) * h
    stem = f'Основи трапеції {a} см і {b} см, висота {h} см. Знайдіть площу трапеції (у см²)'
    return stem, str(s), [str((a + b) * h), str(a * b), str(s + h)], 2


def _geo_rhombus(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    d1 = rng.randint(3, 10) * 2
    d2 = rng.randint(4, 12)
    s = (d1 * d2) // 2
    stem = f'Діагоналі ромба дорівнюють {d1} см і {d2} см. Знайдіть площу ромба (у см²)'
    return stem, str(s), [str(d1 * d2), str(d1 + d2), str(s + d2)], 2


def _geo_circle(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    r = rng.randint(3, 12)
    ask_area = rng.random() > 0.4
    if ask_area:
        stem = f'Знайдіть площу круга радіуса R = {r} см'
        return stem, f'{r * r}π см²', [f'{2 * r}π см²', f'{r}π см²', f'{r * r + r}π см²'], 1
    stem = f'Знайдіть довжину кола радіуса R = {r} см'
    return stem, f'{2 * r}π см', [f'{r * r}π см', f'{r}π см', f'{2 * r + 2}π см'], 1


def _geo_vector_dot(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    x1, y1 = rng.randint(-5, 7), rng.randint(-5, 7)
    x2, y2 = rng.randint(-5, 7), rng.randint(-5, 7)
    ans = x1 * x2 + y1 * y2
    stem = f'Знайдіть скалярний добуток векторів a({x1}; {y1}) та b({x2}; {y2})'
    return (
        stem,
        str(ans),
        [str(x1 * y2 - y1 * x2), str(x1 * x2 - y1 * y2), str(x1 + x2 + y1 + y2)],
        2,
    )


def _geo_pyramid_vol(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    s_base = rng.randint(4, 14) * 3
    h = rng.randint(4, 12)
    v = s_base * h // 3
    stem = f'Площа основи піраміди {s_base} см², висота {h} см. Знайдіть об’єм піраміди (у см³)'
    return stem, str(v), [str(s_base * h), str(s_base * h // 2), str(v + s_base)], 3


def _geo_cylinder_cone(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    r = rng.randint(2, 6)
    h = rng.randint(2, 5) * 3
    is_cone = difficulty == 'hard' or rng.random() > 0.5
    if is_cone:
        v = r * r * h // 3
        stem = f'Радіус основи конуса R = {r} см, висота H = {h} см. Знайдіть об’єм конуса'
        return stem, f'{v}π см³', [f'{r * r * h}π см³', f'{r * h}π см³', f'{v + r * r}π см³'], 3
    v = r * r * h
    stem = f'Радіус основи циліндра R = {r} см, висота H = {h} см. Знайдіть об’єм циліндра'
    return stem, f'{v}π см³', [f'{2 * r * h}π см³', f'{v // 3}π см³', f'{r * h}π см³'], 2


# ---- MECHANICS TEMPLATES -----------------------------------------------------


def _mec_uniform(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    v = rng.randint(4, 24)
    t = rng.randint(3, 14)
    s = v * t
    if rng.random() > 0.5:
        stem = f'Тіло рухається рівномірно зі швидкістю {v} м/с протягом {t} с. Знайдіть шлях (у м)'
        return stem, str(s), [str(v + t), str(s + v), str(max(1, v // t + 1))], 1
    stem = f'Тіло подолало {s} м за {t} с. Знайдіть швидкість руху (у м/с)'
    return stem, str(v), [str(s * t), str(v + t), str(v + 2)], 1


def _mec_accel(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    v0 = rng.randint(2, 10)
    a = rng.randint(2, 6)
    t = rng.randint(2, 6) * 2
    s = v0 * t + a * t * t // 2
    stem = (
        f'Тіло з початковою швидкістю {v0} м/с рухається з прискоренням {a} м/с². '
        f'Який шлях воно пройде за {t} с (у м)?'
    )
    return stem, str(s), [str(v0 * t + a * t * t), str(v0 * t + a * t), str(a * t * t // 2)], 2


def _mec_free_fall(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    t = rng.randint(2, 6)
    h = 10 * t * t // 2
    stem = f'Тіло вільно падає без початкової швидкості {t} с (g = 10 м/с²). З якої висоти воно падало (у м)?'
    return stem, str(h), [str(10 * t * t), str(10 * t), str(h + 10)], 2


def _mec_newton2(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    m = rng.randint(2, 16)
    a = rng.randint(2, 9)
    f = m * a
    if rng.random() > 0.55:
        stem = f'На тіло масою {m} кг діє сила, що надає йому прискорення {a} м/с². Знайдіть силу (у Н)'
        return stem, str(f), [str(m + a), str(f + m), str(max(1, f - a))], 1
    stem = f'Під дією сили {f} Н тіло рухається з прискоренням {a} м/с². Знайдіть масу тіла (у кг)'
    return stem, str(m), [str(f * a), str(m + a), str(m + 2)], 1


def _mec_hooke(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    k = rng.randint(2, 9) * 50
    x_cm = rng.randint(2, 8) * 2
    f = k * x_cm // 100
    stem = f'Пружину жорсткістю {k} Н/м стиснули на {x_cm} см. Яка сила пружності виникла (у Н)?'
    return stem, str(f), [str(k * x_cm), str(f * 10), str(f + k // 10)], 2


def _mec_hydrostatic(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    rho = rng.choice([800, 1000])
    h = rng.randint(2, 9)
    p_kpa = rho * 10 * h // 1000
    stem = f'Знайдіть гідростатичний тиск на глибині {h} м у рідині густиною {rho} кг/м³ (g = 10 м/с², у кПа)'
    return stem, str(p_kpa), [str(p_kpa * 10), str(max(1, p_kpa // 2)), str(h * 10)], 2


def _mec_kinetic(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    m = rng.randint(2, 10) * 2
    v = rng.randint(2, 9)
    ek = m * v * v // 2
    stem = f'Тіло масою {m} кг рухається зі швидкістю {v} м/с. Знайдіть кінетичну енергію (у Дж)'
    return stem, str(ek), [str(m * v * v), str(m * v // 2), str(m * v)], 2


def _mec_power_efficiency(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    a_useful = rng.randint(3, 9) * 20
    eta_pct = rng.choice([50, 60, 75, 80])
    a_total = a_useful * 100 // eta_pct
    stem = f'Корисна робота двигуна {a_useful} Дж, витрачена енергія {a_total} Дж. Знайдіть ККД (у %)'
    return stem, str(eta_pct), [str(100 - eta_pct), str(min(95, eta_pct + 10)), str(max(15, eta_pct - 15))], 3


# ---- THERMO / ELECTRO / OPTICS / QUANTUM TEMPLATES ---------------------------


def _te_first_law(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    du = rng.randint(10, 45) * 10
    work = rng.randint(5, 25) * 10
    q = du + work
    stem = (
        f'Газ отримав {q} Дж теплоти і виконав роботу {work} Дж. '
        'На скільки змінилась внутрішня енергія ΔU (у Дж)?'
    )
    return stem, str(du), [str(q + work), str(du + 20), str(abs(du - 30) or 15)], 2


def _te_carnot(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    t2 = rng.choice([300, 400])
    eta_pct = rng.choice([25, 40, 50, 60])
    t1 = round(t2 / (1 - eta_pct / 100))
    stem = (
        f'Ідеальна теплова машина працює між нагрівником {t1} К і холодильником {t2} К. '
        'Знайдіть максимальний ККД (у %)'
    )
    return (
        stem,
        str(eta_pct),
        [str(100 - eta_pct), str(min(95, eta_pct + 15)), str(max(10, eta_pct - 10))],
        3,
    )


def _te_ohm(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    i = rng.randint(2, 12)
    r = rng.randint(3, 15)
    u = i * r
    if rng.random() > 0.5:
        stem = f'Напруга на резисторі опором {r} Ом дорівнює {u} В. Знайдіть силу струму (у А)'
        return stem, str(i), [str(u * r), str(i + 2), str(r)], 1
    stem = f'По резистору опором {r} Ом тече струм {i} А. Знайдіть напругу на ньому (у В)'
    return stem, str(u), [str(i + r), str(u + r), str(max(1, r // i + 2))], 1


def _te_resistors(rng: random.Random, difficulty: str) -> tuple[str, str, list[str], int]:
    if difficulty == 'easy' or rng.random() > 0.6:
        r1, r2 = rng.randint(4, 18), rng.randint(4, 18)
        stem = f'Два резистори {r1} Ом і {r2} Ом з’єднано послідовно. Знайдіть загальний опір (у Ом)'
        return stem, str(r1 + r2), [str(r1 * r2), str(abs(r1 - r2) + 2), str(r1 + r2 + 4)], 1
    r_eq = rng.randint(2, 6)
    r1 = r_eq * 2
    stem = f'Два однакові резистори по {r1} Ом з’єднано паралельно. Знайдіть загальний опір (у Ом)'
    return stem, str(r_eq), [str(r1 * 2), str(r1), str(r_eq + 2)], 2


def _te_joule_lenz(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    i = rng.randint(2, 5)
    r = rng.randint(3, 10)
    t = rng.randint(2, 6)
    q = i * i * r * t
    stem = (
        f'По провіднику опором {r} Ом тече струм {i} А протягом {t} с. '
        'Яка кількість теплоти виділиться (у Дж)?'
    )
    return stem, str(q), [str(i * r * t), str(i * i * r), str(q + r * t)], 2


def _te_capacitor(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    c = rng.randint(2, 8) * 2
    u = rng.randint(2, 5) * 10
    w = c * u * u // 2
    stem = f'Конденсатор ємністю {c} мкФ заряджено до напруги {u} В. Знайдіть його енергію (у мкДж)'
    return stem, str(w), [str(c * u * u), str(c * u // 2), str(c * u)], 3


def _te_thin_lens(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    d, f, big_f = rng.choice([(30, 60, 20), (20, 20, 10), (15, 30, 10), (24, 40, 15), (30, 30, 15)])
    stem = (
        f'Предмет на відстані {d} см від збиральної лінзи, зображення на відстані {f} см. '
        'Знайдіть фокусну відстань F (у см)'
    )
    return stem, str(big_f), [str(d + f), str((d + f) // 2), str(abs(f - d) or 5)], 3


def _te_decay(rng: random.Random, _difficulty: str) -> tuple[str, str, list[str], int]:
    t_half = rng.randint(2, 6)
    steps = rng.randint(2, 4)
    t = t_half * steps
    mult = 2**steps
    n0 = rng.randint(2, 6) * mult
    n = n0 // mult
    stem = (
        f'Період піврозпаду ізотопу {t_half} діб. '
        f'Скільки з {n0} млн ядер залишиться через {t} діб (у млн)?'
    )
    return stem, str(n), [str(n0 // steps), str(n * 2), str(max(1, n - 1))], 2


TEMPLATES: tuple[_Template, ...] = (
    # Algebra (9)
    _Template('discriminant', 'math', 'algebra', _alg_discriminant),
    _Template('vieta', 'math', 'algebra', _alg_vieta),
    _Template('diff-squares', 'math', 'algebra', _alg_diff_squares),
    _Template('arith-nth', 'math', 'algebra', _alg_arith_nth),
    _Template('arith-sum', 'math', 'algebra', _alg_arith_sum),
    _Template('geom-sum', 'math', 'algebra', _alg_geom_sum),
    _Template('log-eval', 'math', 'algebra', _alg_log),
    _Template('derivative', 'math', 'algebra', _alg_derivative),
    _Template('combinations', 'math', 'algebra', _alg_combinations),
    # Geometry (8)
    _Template('pythagoras', 'math', 'geometry', _geo_pythagoras),
    _Template('tri-area', 'math', 'geometry', _geo_triangle_area),
    _Template('trapezoid', 'math', 'geometry', _geo_trapezoid),
    _Template('rhombus', 'math', 'geometry', _geo_rhombus),
    _Template('circle', 'math', 'geometry', _geo_circle),
    _Template('vector-dot', 'math', 'geometry', _geo_vector_dot),
    _Template('pyramid-vol', 'math', 'geometry', _geo_pyramid_vol),
    _Template('cylinder-cone', 'math', 'geometry', _geo_cylinder_cone),
    # Mechanics (8)
    _Template('uniform', 'physics', 'mechanics', _mec_uniform),
    _Template('accel', 'physics', 'mechanics', _mec_accel),
    _Template('free-fall', 'physics', 'mechanics', _mec_free_fall),
    _Template('newton2', 'physics', 'mechanics', _mec_newton2),
    _Template('hooke', 'physics', 'mechanics', _mec_hooke),
    _Template('hydrostatic', 'physics', 'mechanics', _mec_hydrostatic),
    _Template('kinetic', 'physics', 'mechanics', _mec_kinetic),
    _Template('power-eff', 'physics', 'mechanics', _mec_power_efficiency),
    # Thermo & Electro (8)
    _Template('first-law', 'physics', 'thermo_electro', _te_first_law),
    _Template('carnot', 'physics', 'thermo_electro', _te_carnot),
    _Template('ohm', 'physics', 'thermo_electro', _te_ohm),
    _Template('resistors', 'physics', 'thermo_electro', _te_resistors),
    _Template('joule-lenz', 'physics', 'thermo_electro', _te_joule_lenz),
    _Template('capacitor', 'physics', 'thermo_electro', _te_capacitor),
    _Template('thin-lens', 'physics', 'thermo_electro', _te_thin_lens),
    _Template('decay', 'physics', 'thermo_electro', _te_decay),
)


def _filter_templates(topic: str) -> list[_Template]:
    if topic == 'all':
        return list(TEMPLATES)
    if topic in ('math', 'physics'):
        return [t for t in TEMPLATES if t.subject == topic]
    filtered = [t for t in TEMPLATES if t.topic == topic]
    return filtered if filtered else list(TEMPLATES)


_EASY_KEYS = frozenset({
    'discriminant',
    'vieta',
    'diff-squares',
    'pythagoras',
    'tri-area',
    'circle',
    'uniform',
    'newton2',
    'ohm',
    'resistors',
})


def generate_duel_questions(
    seed: int,
    count: int,
    topic: str = 'all',
    difficulty: str = 'medium',
) -> tuple[DuelQuestion, ...]:
    """Deterministically generates `count` procedural duel problems for `(seed, topic, difficulty)`."""
    rng = random.Random(seed)
    pool = _filter_templates(topic)
    rng.shuffle(pool)

    if difficulty == 'easy':
        pool.sort(key=lambda t: (0 if t.key in _EASY_KEYS else 1))

    picked: list[DuelQuestion] = []
    for idx in range(count):
        tpl = pool[idx % len(pool)]
        stem, answer, wrong_candidates, base_diff = tpl.builder(rng, difficulty)
        options, correct_idx = _unique_options(rng, answer, wrong_candidates)
        picked.append(
            DuelQuestion(
                id=f'gen-{tpl.topic}-{tpl.key}-{idx}',
                stem=stem,
                options=options,
                correct=correct_idx,
                subject=tpl.subject,
                topic=tpl.topic,
                difficulty=base_diff,
            )
        )
    return tuple(picked)
