from src.team import constants as c
from src.team.questions import BANK, QUESTIONS_BY_ID, pick_questions


def test_every_question_has_four_distinct_options_and_a_valid_key() -> None:
    for question in BANK:
        assert len(question.options) == 4, question.id
        assert len(set(question.options)) == 4, question.id
        assert 0 <= question.correct < 4, question.id
        assert question.stem.strip(), question.id
        assert all(option.strip() for option in question.options), question.id


def test_question_ids_are_unique_and_indexed() -> None:
    ids = [question.id for question in BANK]
    assert len(ids) == len(set(ids))
    assert set(QUESTIONS_BY_ID) == set(ids)


def test_bank_is_large_enough_for_a_full_match_with_variety() -> None:
    assert len(BANK) >= 2 * c.ROUNDS
    for narrow_topic in ('algebra', 'geometry', 'mechanics', 'thermo_electro'):
        topic_items = [q for q in BANK if q.topic == narrow_topic]
        assert len(topic_items) >= 12, narrow_topic


def test_pick_questions_is_deterministic_per_seed_and_distinct_within_a_match() -> None:
    first = pick_questions(seed=7, count=c.ROUNDS)
    assert first == pick_questions(seed=7, count=c.ROUNDS)
    assert len(first) == c.ROUNDS
    assert len({question.id for question in first}) == c.ROUNDS
    assert first != pick_questions(seed=8, count=c.ROUNDS)


def test_pick_questions_filters_by_topic_and_subject() -> None:
    for topic in ('algebra', 'geometry', 'mechanics', 'thermo_electro'):
        picked = pick_questions(seed=11, count=c.ROUNDS, topic=topic, difficulty='hard')
        assert len(picked) == c.ROUNDS
        assert len({q.id for q in picked}) == c.ROUNDS
        assert all(q.topic == topic for q in picked)

    math_picked = pick_questions(seed=11, count=c.ROUNDS, topic='math', difficulty='medium')
    assert len(math_picked) == c.ROUNDS
    assert all(q.subject == 'math' for q in math_picked)

    physics_picked = pick_questions(seed=11, count=c.ROUNDS, topic='physics', difficulty='easy')
    assert len(physics_picked) == c.ROUNDS
    assert all(q.subject == 'physics' for q in physics_picked)
