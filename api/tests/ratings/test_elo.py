from src.ratings.elo import (
    NARROW_TOPIC_SOFT_CAP,
    calculate_elo_delta,
    effective_elo_multiplier,
    expected_score,
    k_factor,
)


def test_expected_score_is_symmetric_and_bounded() -> None:
    assert expected_score(1000, 1000) == 0.5
    high = expected_score(1400, 1000)
    low = expected_score(1000, 1400)
    assert abs(high + low - 1.0) < 1e-9
    assert high > 0.9


def test_k_factor_uses_calibration_mid_and_high_tiers() -> None:
    assert k_factor(1000, 0) == 40
    assert k_factor(1800, 9) == 40
    assert k_factor(1200, 10) == 32
    assert k_factor(1599, 25) == 32
    assert k_factor(1600, 25) == 24


def test_effective_elo_multiplier_combines_topic_and_difficulty_weights() -> None:
    assert effective_elo_multiplier('all', 'medium') == 1.0
    assert effective_elo_multiplier('all', 'hard') == 1.15
    assert effective_elo_multiplier('math', 'easy') == round(0.85 * 0.80, 2)
    assert effective_elo_multiplier('algebra', 'medium') == 0.65


def test_equal_rating_calibrator_match_yields_standard_twenty_point_swing() -> None:
    win = calculate_elo_delta(1000, 1000, 1.0, matches_played=0, topic='all', difficulty='medium')
    loss = calculate_elo_delta(1000, 1000, 0.0, matches_played=0, topic='all', difficulty='medium')
    draw = calculate_elo_delta(1000, 1000, 0.5, matches_played=0, topic='all', difficulty='medium')
    assert (win, loss, draw) == (20, -20, 0)


def test_upset_win_awards_more_points_than_expected_win() -> None:
    upset = calculate_elo_delta(1000, 1400, 1.0, matches_played=12, topic='all', difficulty='medium')
    expected = calculate_elo_delta(1400, 1000, 1.0, matches_played=12, topic='all', difficulty='medium')
    assert upset > 25
    assert 1 <= expected <= 5


def test_draw_against_stronger_opponent_grants_positive_delta() -> None:
    delta = calculate_elo_delta(1000, 1400, 0.5, matches_played=12, topic='all', difficulty='medium')
    assert delta > 10


def test_narrow_topic_soft_cap_reduces_positive_gains_above_threshold() -> None:
    below_cap = calculate_elo_delta(
        NARROW_TOPIC_SOFT_CAP - 50,
        NARROW_TOPIC_SOFT_CAP - 50,
        1.0,
        matches_played=20,
        topic='algebra',
        difficulty='medium',
    )
    above_cap = calculate_elo_delta(
        NARROW_TOPIC_SOFT_CAP,
        NARROW_TOPIC_SOFT_CAP,
        1.0,
        matches_played=20,
        topic='algebra',
        difficulty='medium',
    )
    above_cap_loss = calculate_elo_delta(
        NARROW_TOPIC_SOFT_CAP,
        NARROW_TOPIC_SOFT_CAP,
        0.0,
        matches_played=20,
        topic='algebra',
        difficulty='medium',
    )
    assert below_cap > above_cap
    assert abs(above_cap_loss) > above_cap
