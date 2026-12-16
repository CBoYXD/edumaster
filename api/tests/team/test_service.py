"""Battle rules as pure transitions. Time is passed in explicitly, so every case is deterministic."""

import itertools

import pytest

from src.team import constants as c
from src.team import service
from src.team.domain import CancelReason, Match, Origin, Profile, SeatResult, Status
from src.team.repo import Store

NOW = 10_000_000


@pytest.fixture(autouse=True)
def fixed_identifiers(monkeypatch: pytest.MonkeyPatch) -> None:
    rooms = (f'ROOM{number:02d}' for number in itertools.count(1))
    monkeypatch.setattr(service, 'new_seed', lambda: 4242)
    monkeypatch.setattr(service, 'new_room_code', lambda _store: next(rooms))


def player(number: int, points: int = 1000) -> Profile:
    key, name = service.tier_for(points)
    return Profile(
        user_id=f'u{number}', callsign=f'Гравець {number}', rating_points=points, tier_key=key, tier_name=name
    )


def start_duel(store: Store, now: int = NOW) -> Match:
    """Two strangers queue, get matched, ready up. Returns the playing match."""
    assert service.queue_join(store, player(1), 'duel', now) is None
    match = service.queue_join(store, player(2), 'duel', now)
    assert match is not None
    service.set_ready(store, 'u1', True, now)
    service.set_ready(store, 'u2', True, now)
    assert match.status is Status.PLAYING
    return match


def wrong_choice(match: Match) -> str:
    assert match.round is not None
    return next(choice for choice, _ in match.round.choices if choice != match.round.correct_choice_id)


def test_tier_thresholds_follow_the_rating() -> None:
    assert service.tier_for(0)[0] == 'novice'
    assert service.tier_for(999)[0] == 'novice'
    assert service.tier_for(1000)[0] == 'scholar'
    assert service.tier_for(1099)[0] == 'scholar'
    assert service.tier_for(1100)[0] == 'expert'
    assert service.tier_for(1250)[0] == 'master'
    assert service.tier_for(3000) == ('master', 'Майстер')


def test_duel_queue_pairs_the_first_waiting_stranger_with_the_next_arrival() -> None:
    store = Store()
    assert service.queue_join(store, player(1), 'duel', NOW) is None
    match = service.queue_join(store, player(2), 'duel', NOW)
    assert match is not None
    assert match.origin is Origin.QUEUE
    assert [seat.user_id for seat in match.seats] == ['u1', 'u2']
    assert [seat.team_id for seat in match.seats] == ['alpha', 'omega']
    assert match.deadline_ms == NOW + c.MATCH_READY_TTL_MS
    assert len(store.queue('duel')) == 0
    assert store.presence['u1'].kind == 'room' and store.presence['u2'].key == match.room_code


def test_team_queue_waits_for_four_and_alternates_teams_in_arrival_order() -> None:
    store = Store()
    for number in (1, 2, 3):
        assert service.queue_join(store, player(number), 'team2v2', NOW) is None
    match = service.queue_join(store, player(4), 'team2v2', NOW)
    assert match is not None
    assert [(seat.user_id, seat.team_id) for seat in match.seats] == [
        ('u1', 'alpha'),
        ('u2', 'omega'),
        ('u3', 'alpha'),
        ('u4', 'omega'),
    ]


def test_one_active_queue_or_room_per_account() -> None:
    store = Store()
    service.queue_join(store, player(1), 'duel', NOW)
    with pytest.raises(service.BattleError) as busy:
        service.queue_join(store, player(1), 'team2v2', NOW)
    assert busy.value.code == 'busy'
    with pytest.raises(service.BattleError):
        service.create_room(store, player(1), 'duel', NOW)


def test_queue_leave_removes_only_that_entry_and_reports_it() -> None:
    store = Store()
    service.queue_join(store, player(1), 'team2v2', NOW)
    service.queue_join(store, player(2), 'team2v2', NOW)
    assert service.queue_leave(store, 'u1') is True
    assert service.queue_leave(store, 'u1') is False
    assert [entry.profile.user_id for entry in store.queue('team2v2')] == ['u2']
    assert 'u1' not in store.presence and 'u2' in store.presence


def test_queue_is_bounded(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(c, 'MAX_QUEUE_LENGTH', 2)
    store = Store()
    service.queue_join(store, player(1), 'team2v2', NOW)
    service.queue_join(store, player(2), 'team2v2', NOW)
    with pytest.raises(service.BattleError) as full:
        service.queue_join(store, player(3), 'team2v2', NOW)
    assert full.value.code == 'queue_full'
    assert 'u3' not in store.presence


def test_bad_format_is_rejected_before_any_state_changes() -> None:
    store = Store()
    with pytest.raises(service.BattleError) as bad:
        service.queue_join(store, player(1), 'team5v5', NOW)
    assert bad.value.code == 'bad_format'
    assert store.presence == {} and store.rooms == {}


def test_friend_room_fills_the_least_crowded_team_and_rejects_extra_players() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'team2v2', NOW)
    assert host.origin is Origin.FRIEND and host.host_id == 'u1'
    assert host.deadline_ms == NOW + c.FRIEND_ROOM_TTL_MS
    service.join_room(store, player(2), host.room_code)
    service.join_room(store, player(3), host.room_code)
    service.join_room(store, player(4), host.room_code)
    # Least crowded team first; a tie goes to alpha.
    assert [seat.team_id for seat in host.seats] == ['alpha', 'omega', 'alpha', 'omega']
    with pytest.raises(service.BattleError) as full:
        service.join_room(store, player(5), host.room_code)
    assert full.value.code == 'room_full'


def test_duel_friend_room_holds_two_players() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'duel', NOW)
    service.join_room(store, player(2), host.room_code)
    with pytest.raises(service.BattleError) as full:
        service.join_room(store, player(3), host.room_code)
    assert full.value.code == 'room_full'


def test_join_errors_for_unknown_queued_and_started_rooms() -> None:
    store = Store()
    with pytest.raises(service.BattleError) as missing:
        service.join_room(store, player(1), 'NOPE00')
    assert missing.value.code == 'not_found'

    service.queue_join(store, player(1), 'duel', NOW)
    queued = service.queue_join(store, player(2), 'duel', NOW)
    assert queued is not None
    with pytest.raises(service.BattleError) as queue_only:
        service.join_room(store, player(3), queued.room_code)
    assert queue_only.value.code == 'not_joinable'

    friend = service.create_room(store, player(4), 'duel', NOW)
    service.join_room(store, player(5), friend.room_code)
    service.set_ready(store, 'u4', True, NOW)
    service.set_ready(store, 'u5', True, NOW)
    assert friend.status is Status.PLAYING
    with pytest.raises(service.BattleError) as started:
        service.join_room(store, player(6), friend.room_code)
    assert started.value.code == 'not_waiting'


def test_no_premature_start_for_an_incomplete_roster_or_partial_readiness() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'team2v2', NOW)
    for number in (2, 3):
        service.join_room(store, player(number), host.room_code)
    for number in (1, 2, 3):
        service.set_ready(store, f'u{number}', True, NOW)
    assert host.status is Status.WAITING  # three of four seats

    service.join_room(store, player(4), host.room_code)
    service.set_ready(store, 'u4', True, NOW)
    assert host.status is Status.PLAYING


def test_match_waits_until_every_seat_is_ready_and_connected() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'duel', NOW)
    service.join_room(store, player(2), host.room_code)
    service.set_ready(store, 'u1', True, NOW)
    assert host.status is Status.WAITING

    service.disconnect(store, 'u2')
    service.set_ready(store, 'u2', True, NOW)
    assert host.status is Status.WAITING  # ready, but its connection is down

    # The last seat returns with everyone ready: the match starts on reconnect, not on the next ready tap.
    service.reconnect(store, 'u2', NOW)
    assert host.status is Status.PLAYING
    assert host.round is not None and host.round.index == 0


def test_switching_team_needs_room_capacity_and_clears_readiness() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'team2v2', NOW)
    service.join_room(store, player(2), host.room_code)  # omega
    service.join_room(store, player(3), host.room_code)  # alpha: a tie goes to alpha
    service.join_room(store, player(4), host.room_code)  # omega, which now holds two seats
    service.set_ready(store, 'u3', True, NOW)
    with pytest.raises(service.BattleError) as full:
        service.switch_team(store, 'u1', 'omega')
    assert full.value.code == 'team_full'
    with pytest.raises(service.BattleError) as unknown:
        service.switch_team(store, 'u1', 'sigma')
    assert unknown.value.code == 'bad_team'

    service.leave(store, 'u4', NOW)  # omega now holds one seat
    service.switch_team(store, 'u3', 'omega')
    seat = host.seat_of('u3')
    assert seat is not None and seat.team_id == 'omega' and seat.ready is False


def test_host_passes_on_when_the_host_leaves_a_waiting_room() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'duel', NOW)
    service.join_room(store, player(2), host.room_code)
    result = service.leave(store, 'u1', NOW)
    assert result is host
    assert host.status is Status.WAITING and host.host_id == 'u2'
    assert 'u1' not in store.presence


def test_last_leaver_cancels_the_empty_room() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'duel', NOW)
    service.leave(store, 'u1', NOW)
    assert host.status is Status.CANCELLED
    assert host.cancel_reason == CancelReason.PLAYER_LEFT.value


def test_leaving_a_queue_formed_match_cancels_it_for_everyone_unrated() -> None:
    store = Store()
    match = start_duel_waiting(store)
    service.leave(store, 'u1', NOW)
    assert match.status is Status.CANCELLED
    assert match.cancel_reason == 'player_left'
    assert match.result is None


def start_duel_waiting(store: Store) -> Match:
    service.queue_join(store, player(1), 'duel', NOW)
    match = service.queue_join(store, player(2), 'duel', NOW)
    assert match is not None
    return match


def test_leaving_a_running_match_cancels_it_without_a_result() -> None:
    store = Store()
    match = start_duel(store)
    service.leave(store, 'u2', NOW + 1)
    assert match.status is Status.CANCELLED and match.result is None
    assert match.cancel_reason == CancelReason.PLAYER_LEFT.value


def test_leave_from_a_terminal_match_only_drops_the_leavers_presence() -> None:
    store = Store()
    match = start_duel(store)
    service.leave(store, 'u2', NOW)
    service.leave(store, 'u1', NOW)  # the match is already cancelled; the reason stays
    assert match.cancel_reason == CancelReason.PLAYER_LEFT.value
    assert 'u1' not in store.presence


def test_disconnect_holds_the_seat_until_the_grace_runs_out() -> None:
    store = Store()
    match = start_duel(store)
    assert service.disconnect(store, 'u1') is match
    assert match.seat_of('u1').connected is False
    assert service.on_grace_expired(store, match.room_code, 'u1') is match
    assert match.status is Status.CANCELLED
    assert match.cancel_reason == CancelReason.DISCONNECTED.value


def test_reconnect_within_grace_keeps_the_same_slot_and_round() -> None:
    store = Store()
    match = start_duel(store)
    round_id = match.round.id
    service.disconnect(store, 'u1')
    service.reconnect(store, 'u1', NOW)
    assert match.seat_of('u1').connected is True
    assert match.round.id == round_id
    service.on_grace_expired(store, match.room_code, 'u1')
    assert match.status is Status.PLAYING  # reconnected in time: nothing to cancel


def test_grace_expiry_removes_a_seat_from_a_waiting_friend_room() -> None:
    store = Store()
    host = service.create_room(store, player(1), 'duel', NOW)
    service.join_room(store, player(2), host.room_code)
    service.disconnect(store, 'u2')
    service.on_grace_expired(store, host.room_code, 'u2')
    assert [seat.user_id for seat in host.seats] == ['u1']
    assert 'u2' not in store.presence and host.status is Status.WAITING


def test_queued_accounts_drop_out_of_the_queue_on_disconnect() -> None:
    store = Store()
    service.queue_join(store, player(1), 'duel', NOW)
    assert service.disconnect(store, 'u1') is None
    assert 'u1' not in store.presence
    assert list(store.queue('duel')) == []


def test_answer_rules_reject_each_invalid_case_with_a_stable_code() -> None:
    store = Store()
    match = start_duel(store)
    round_ = match.round
    assert round_ is not None
    right = round_.correct_choice_id

    with pytest.raises(service.BattleError) as stale:
        service.answer(store, 'u1', 'not-this-round', right, NOW)
    assert stale.value.code == 'stale_round'

    with pytest.raises(service.BattleError) as bad:
        service.answer(store, 'u1', round_.id, 'made-up-choice', NOW)
    assert bad.value.code == 'bad_choice'

    late = round_.deadline_ms + 1
    with pytest.raises(service.BattleError) as expired:
        service.answer(store, 'u1', round_.id, right, late)
    assert expired.value.code == 'time_up'

    service.answer(store, 'u1', round_.id, right, NOW + 10)
    with pytest.raises(service.BattleError) as twice:
        service.answer(store, 'u1', round_.id, right, NOW + 20)
    assert twice.value.code == 'already_answered'


def test_answers_outside_a_running_match_are_rejected() -> None:
    store = Store()
    service.queue_join(store, player(1), 'duel', NOW)
    service.queue_join(store, player(2), 'duel', NOW)
    with pytest.raises(service.BattleError) as waiting:
        service.answer(store, 'u1', 'x', 'y', NOW)
    assert waiting.value.code == 'not_playing'
    with pytest.raises(service.BattleError) as nobody:
        service.answer(Store(), 'u1', 'x', 'y', NOW)
    assert nobody.value.code == 'not_in_room'


def test_points_are_server_derived_from_the_clock() -> None:
    store = Store()
    match = start_duel(store)
    round_ = match.round
    assert round_ is not None
    service.answer(store, 'u1', round_.id, round_.correct_choice_id, NOW)  # full time left
    service.answer(store, 'u2', round_.id, wrong_choice(match), NOW)
    assert match.seat_of('u1').score == c.BASE_POINTS + c.SPEED_BONUS_MAX
    assert match.seat_of('u2').score == 0


def test_points_join_the_score_only_at_reveal() -> None:
    """Before the reveal every published score is the previous round's total, whatever was answered."""
    store = Store()
    match = start_duel(store)
    round_ = match.round
    assert round_ is not None
    service.answer(store, 'u1', round_.id, round_.correct_choice_id, NOW)
    assert match.seat_of('u1').score == 0
    assert match.team_score('alpha') == 0
    assert round_.answers['u1'].points > 0  # the points are recorded, just not yet counted
    service.answer(store, 'u2', round_.id, wrong_choice(match), NOW)
    assert round_.revealed
    assert match.seat_of('u1').score == round_.answers['u1'].points
    assert match.team_score('alpha') == round_.answers['u1'].points


def test_speed_bonus_is_linear_and_bounded() -> None:
    assert service.round_bonus(c.ROUND_MS) == c.SPEED_BONUS_MAX
    assert service.round_bonus(0) == 0
    assert service.round_bonus(-5) == 0
    assert service.round_bonus(c.ROUND_MS * 10) == c.SPEED_BONUS_MAX
    half = service.round_bonus(c.ROUND_MS // 2)
    assert 0 < half < c.SPEED_BONUS_MAX


def test_round_closes_once_everyone_answered_and_reveals_the_key_then() -> None:
    store = Store()
    match = start_duel(store)
    round_ = match.round
    assert round_ is not None
    service.answer(store, 'u1', round_.id, round_.correct_choice_id, NOW)
    assert not round_.revealed
    service.answer(store, 'u2', round_.id, wrong_choice(match), NOW)
    assert round_.revealed
    with pytest.raises(service.BattleError) as after:
        service.answer(store, 'u2', round_.id, wrong_choice(match), NOW)
    assert after.value.code == 'stale_round'


def test_timeout_closes_the_round_with_zero_points_for_silent_seats() -> None:
    store = Store()
    match = start_duel(store)
    round_ = match.round
    assert round_ is not None
    service.answer(store, 'u1', round_.id, round_.correct_choice_id, NOW)
    assert service.on_phase_timer(store, match.room_code, match.phase_seq, round_.deadline_ms) is match
    assert round_.revealed
    assert round_.answers['u2'].choice_id is None and round_.answers['u2'].points == 0
    assert match.seat_of('u2').score == 0


def test_stale_phase_timers_change_nothing() -> None:
    store = Store()
    match = start_duel(store)
    round_ = match.round
    assert round_ is not None
    stale_seq = match.phase_seq
    service.answer(store, 'u1', round_.id, round_.correct_choice_id, NOW)
    service.answer(store, 'u2', round_.id, wrong_choice(match), NOW)
    assert match.phase_seq != stale_seq
    assert service.on_phase_timer(store, match.room_code, stale_seq, round_.deadline_ms + 999_999) is None
    assert match.round is round_ and round_.revealed


def test_a_full_match_walks_every_round_then_waits_to_settle() -> None:
    store = Store()
    match = start_duel(store)
    guard = 0
    while match.status is Status.PLAYING:
        current = match.round
        assert current is not None
        at = current.reveal_until_ms if current.revealed else current.deadline_ms
        service.on_phase_timer(store, match.room_code, match.phase_seq, at)
        guard += 1
        assert guard < 2 * c.ROUNDS + 2
    assert match.status is Status.SETTLING
    assert match.round is not None and match.round.index == c.ROUNDS - 1


def test_draw_has_no_winner_when_team_totals_are_equal() -> None:
    store = Store()
    match = start_duel(store)
    assert service.winner_of(match) is None  # both at zero


def test_winner_is_the_team_with_more_points() -> None:
    store = Store()
    match = start_duel(store)
    match.seat_of('u2').score = 40
    match.seat_of('u1').score = 90
    assert service.winner_of(match) == 'alpha'


def test_retry_is_only_for_failed_settlements() -> None:
    store = Store()
    match = start_duel(store)
    with pytest.raises(service.BattleError) as playing:
        service.retry_settlement(store, 'u1')
    assert playing.value.code == 'not_failed'

    service.begin_settlement(match)
    service.mark_failed(match, NOW)
    assert match.status is Status.FAILED and match.deadline_ms == NOW + c.FAILED_TTL_MS
    service.retry_settlement(store, 'u1')
    assert match.status is Status.SETTLING and match.deadline_ms is None


def test_failed_settlement_expires_into_an_unrated_cancel() -> None:
    store = Store()
    match = start_duel(store)
    service.begin_settlement(match)
    service.mark_failed(match, NOW)
    assert service.on_phase_timer(store, match.room_code, match.phase_seq, NOW + c.FAILED_TTL_MS) is match
    assert match.status is Status.CANCELLED
    assert match.cancel_reason == CancelReason.SETTLE_EXPIRED.value


def test_terminal_matches_reject_every_command() -> None:
    store = Store()
    match = start_duel(store)
    service.leave(store, 'u2', NOW)
    with pytest.raises(service.BattleError):
        service.set_ready(store, 'u1', True, NOW)
    assert match.status is Status.CANCELLED


def test_release_frees_presence_so_the_same_accounts_can_queue_again() -> None:
    store = Store()
    match = start_duel(store)
    service.leave(store, 'u2', NOW)
    assert service.release(store, match) is not None
    assert store.rooms == {} and store.presence == {}
    assert service.queue_join(store, player(1), 'duel', NOW) is None


def test_room_count_is_bounded(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(c, 'MAX_ROOMS', 1)
    store = Store()
    service.create_room(store, player(1), 'duel', NOW)
    with pytest.raises(service.BattleError) as full:
        service.create_room(store, player(2), 'duel', NOW)
    assert full.value.code == 'rooms_full'


def test_settled_result_records_team_scores_and_seat_results() -> None:
    store = Store()
    match = start_duel(store)
    match.seat_of('u1').score = 150
    service.begin_settlement(match)
    seats = [
        SeatResult(user_id='u1', team_id='alpha', score=150, rating_delta=35, rating_after=1035),
        SeatResult(user_id='u2', team_id='omega', score=0, rating_delta=-15, rating_after=985),
    ]
    service.mark_settled(match, seats, 'alpha')
    assert match.status is Status.FINISHED
    assert match.result is not None
    assert match.result.team_scores == {'alpha': 150, 'omega': 0}
    assert match.result.winner_team_id == 'alpha'


def test_matchmaking_queues_are_separated_by_mode_and_mode_reaches_battle_view() -> None:
    from src.team.schemas import battle_view, queue_view

    store = Store()
    assert service.queue_join(store, player(1), 'duel', NOW, mode='terminal') is None
    assert service.queue_join(store, player(2), 'duel', NOW, mode='tower') is None

    match = service.queue_join(store, player(3), 'duel', NOW, mode='terminal')
    assert match is not None
    assert match.mode == 'terminal'
    assert [seat.user_id for seat in match.seats] == ['u1', 'u3']

    view = battle_view(match, 'u1', NOW)
    assert view.mode == 'terminal'
    assert view.topic == 'all'
    assert view.difficulty == 'medium'
    assert queue_view('duel', 'tower', 'all', 'medium', NOW + 10_000, NOW).mode == 'tower'


def test_unknown_mode_is_rejected_by_queue_and_room_creation() -> None:
    store = Store()
    with pytest.raises(service.BattleError) as q_err:
        service.queue_join(store, player(1), 'duel', NOW, mode='unknown')
    assert q_err.value.code == 'bad_mode'

    with pytest.raises(service.BattleError) as r_err:
        service.create_room(store, player(1), 'duel', NOW, mode='unknown')
    assert r_err.value.code == 'bad_mode'


def test_queues_are_separated_by_topic_and_difficulty_and_timer_scales_with_difficulty() -> None:
    from src.team.schemas import battle_view

    store = Store()
    assert (
        service.queue_join(store, player(1), 'duel', NOW, mode='classic', topic='algebra', difficulty='hard')
        is None
    )
    assert (
        service.queue_join(store, player(2), 'duel', NOW, mode='classic', topic='geometry', difficulty='hard')
        is None
    )
    assert (
        service.queue_join(store, player(3), 'duel', NOW, mode='classic', topic='algebra', difficulty='easy')
        is None
    )

    hard_match = service.queue_join(
        store, player(4), 'duel', NOW, mode='classic', topic='algebra', difficulty='hard'
    )
    assert hard_match is not None
    assert hard_match.mode == 'classic'
    assert hard_match.topic == 'algebra'
    assert hard_match.difficulty == 'hard'
    assert [seat.user_id for seat in hard_match.seats] == ['u1', 'u4']

    hard_view = battle_view(hard_match, 'u1', NOW)
    assert hard_view.topic == 'algebra'
    assert hard_view.difficulty == 'hard'
    assert hard_view.elo_multiplier == round(0.65 * 1.15, 3)
    service.start_match(hard_match, NOW)
    assert hard_match.round is not None
    assert hard_match.round.deadline_ms == NOW + c.ROUND_MS_BY_DIFFICULTY['hard']

    easy_match = service.queue_join(
        store, player(5), 'duel', NOW, mode='classic', topic='algebra', difficulty='easy'
    )
    assert easy_match is not None
    service.start_match(easy_match, NOW)
    assert easy_match.round is not None
    assert easy_match.round.deadline_ms == NOW + c.ROUND_MS_BY_DIFFICULTY['easy']

    with pytest.raises(service.BattleError) as topic_err:
        service.queue_join(store, player(6), 'duel', NOW, topic='astronomy')
    assert topic_err.value.code == 'bad_topic'

    with pytest.raises(service.BattleError) as diff_err:
        service.create_room(store, player(6), 'duel', NOW, difficulty='insane')
    assert diff_err.value.code == 'bad_difficulty'
