"""Weighted Elo rating calculation for online duels and 2v2 matches.

Topic weights scale rating gain/loss based on curriculum breadth (full course = 100%, single subject = 85%,
narrow topic = 65%), difficulty scales risk/reward (easy = 80%, medium = 100%, hard = 115%), and an
anti-farming soft cap halves positive gains above 1400 Elo on narrow topics.
"""

TOPIC_ELO_WEIGHTS: dict[str, float] = {
    'all': 1.00,
    'math': 0.85,
    'physics': 0.85,
    'algebra': 0.65,
    'geometry': 0.65,
    'mechanics': 0.65,
    'thermo_electro': 0.65,
}

DIFFICULTY_ELO_WEIGHTS: dict[str, float] = {
    'easy': 0.80,
    'medium': 1.00,
    'hard': 1.15,
}

NARROW_TOPIC_SOFT_CAP = 1400


def expected_score(player_rating: float, opponent_rating: float) -> float:
    return float(1.0 / (1.0 + 10.0 ** ((opponent_rating - player_rating) / 400.0)))


def k_factor(rating: int, matches_played: int) -> int:
    if matches_played < 10:
        return 40
    if rating < 1600:
        return 32
    return 24


def effective_elo_multiplier(topic: str, difficulty: str) -> float:
    t_weight = TOPIC_ELO_WEIGHTS.get(topic, 1.0)
    d_weight = DIFFICULTY_ELO_WEIGHTS.get(difficulty, 1.0)
    return round(t_weight * d_weight, 3)


def calculate_elo_delta(
    player_rating: int,
    opponent_rating: float,
    actual_score: float,
    *,
    matches_played: int = 0,
    topic: str = 'all',
    difficulty: str = 'medium',
) -> int:
    mult = effective_elo_multiplier(topic, difficulty)
    k = k_factor(player_rating, matches_played)
    exp = expected_score(player_rating, opponent_rating)
    raw = k * mult * (actual_score - exp)

    if TOPIC_ELO_WEIGHTS.get(topic, 1.0) < 1.0 and player_rating >= NARROW_TOPIC_SOFT_CAP and raw > 0:
        raw *= 0.5

    delta = round(raw)
    if actual_score >= 1.0 and delta < 1:
        delta = 1
    elif actual_score <= 0.0 and delta > -1:
        delta = -1
    return delta
