"""Battle rules as pure transitions over a `Store`.

Nothing here does I/O or reads a clock: every function takes `now` (epoch ms) explicitly, so each rule is
deterministic under test. The WebSocket layer owns timers, sockets and the database write, and calls these
functions from one event loop, so each transition runs to completion with no interleaving.
"""

import random
import secrets

from src.team import constants as c
from src.team.domain import (
    Answer,
    CancelReason,
    Match,
    Origin,
    Profile,
    QueueEntry,
    Result,
    Round,
    Seat,
    SeatResult,
    Status,
)
from src.team.questions import pick_questions
from src.team.repo import Presence, Room, Store


class BattleError(Exception):
    """A rejected command. `code` is stable for clients to branch on; `message` is Ukrainian display text."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def tier_for(rating_points: int) -> tuple[str, str]:
    """(key, Ukrainian name) of the highest tier the rating reaches."""
    key, name = c.RATING_TIERS[0][1], c.RATING_TIERS[0][2]
    for threshold, tier_key, tier_name in c.RATING_TIERS:
        if rating_points >= threshold:
            key, name = tier_key, tier_name
    return key, name


def new_room_code(store: Store) -> str:
    while True:
        code = ''.join(secrets.choice(c.ROOM_CODE_ALPHABET) for _ in range(c.ROOM_CODE_LENGTH))
        if code not in store.rooms:
            return code


def new_token(num_bytes: int) -> str:
    """Opaque IDs for rounds and choices. Random, never derived from the seed or the answer key."""
    return secrets.token_urlsafe(num_bytes)


def new_seed() -> int:
    return secrets.randbelow(c.MAX_SEED) + 1


def _ensure_free(store: Store, user_id: str) -> None:
    if user_id in store.presence:
        raise BattleError('busy', 'Ви вже в черзі або в кімнаті.')


def _ensure_room_capacity(store: Store) -> None:
    if len(store.rooms) >= c.MAX_ROOMS:
        raise BattleError('rooms_full', 'Забагато активних кімнат. Спробуйте пізніше.')


def _seat(profile: Profile, team_id: str) -> Seat:
    return Seat(
        user_id=profile.user_id,
        callsign=profile.callsign,
        team_id=team_id,
        tier_key=profile.tier_key,
        tier_name=profile.tier_name,
        rating_points=profile.rating_points,
    )


def _least_crowded_team(match: Match) -> str:
    """Team with the fewest seats; ties go to the earlier team."""
    return min(c.TEAM_IDS, key=match.team_size)


def _register(store: Store, match: Match) -> None:
    store.rooms[match.room_code] = Room(match=match)
    for seat in match.seats:
        store.presence[seat.user_id] = Presence('room', match.room_code)


def _room_of(store: Store, user_id: str) -> Match:
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'room':
        raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
    room = store.rooms.get(presence.key)
    if room is None:
        raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
    return room.match


def room_match(store: Store, room_code: str) -> Match | None:
    room = store.rooms.get(room_code)
    return room.match if room is not None else None


def is_terminal(match: Match) -> bool:
    return match.status in (Status.FINISHED, Status.CANCELLED)


# --- Queue and rooms ----------------------------------------------------------


def _queue_key(format: str, mode: str, topic: str, difficulty: str) -> str:
    if mode == c.DEFAULT_MODE and topic == c.DEFAULT_TOPIC and difficulty == c.DEFAULT_DIFFICULTY:
        return format
    return f'{format}:{mode}:{topic}:{difficulty}'


def queue_join(
    store: Store,
    profile: Profile,
    format: str,
    now: int,
    mode: str = c.DEFAULT_MODE,
    topic: str = c.DEFAULT_TOPIC,
    difficulty: str = c.DEFAULT_DIFFICULTY,
) -> Match | None:
    """Enqueue for a stranger match. Returns the new match once a full FIFO group has formed."""
    if format not in c.FORMAT_SEATS:
        raise BattleError('bad_format', 'Невідомий формат матчу.')
    if mode not in c.WORLD_MODES:
        raise BattleError('bad_mode', 'Невідомий режим гри.')
    if topic not in c.DUEL_TOPICS:
        raise BattleError('bad_topic', 'Невідома тема дуелі.')
    if difficulty not in c.DIFFICULTIES:
        raise BattleError('bad_difficulty', 'Невідома складність.')
    _ensure_free(store, profile.user_id)
    key = _queue_key(format, mode, topic, difficulty)
    queue = store.queue(key)
    seats_needed = c.FORMAT_SEATS[format]
    if len(queue) + 1 < seats_needed:
        if len(queue) >= c.MAX_QUEUE_LENGTH:
            raise BattleError('queue_full', 'Черга переповнена. Спробуйте пізніше.')
        queue.append(
            QueueEntry(
                profile, format, now, now + c.QUEUE_TTL_MS, mode=mode, topic=topic, difficulty=difficulty
            )
        )
        store.presence[profile.user_id] = Presence('queue', key)
        return None

    _ensure_room_capacity(store)
    # FIFO: the longest-waiting entries come first; the newcomer takes the last seat of the group.
    group = [queue.popleft() for _ in range(seats_needed - 1)]
    group.append(
        QueueEntry(
            profile, format, now, now + c.QUEUE_TTL_MS, mode=mode, topic=topic, difficulty=difficulty
        )
    )
    seats = [_seat(entry.profile, c.TEAM_IDS[index % 2]) for index, entry in enumerate(group)]
    seed = new_seed()
    match = Match(
        room_code=new_room_code(store),
        seed=seed,
        format=format,
        mode=mode,
        topic=topic,
        difficulty=difficulty,
        origin=Origin.QUEUE,
        host_id=None,
        status=Status.WAITING,
        seats=seats,
        questions=pick_questions(seed, c.ROUNDS, topic=topic, difficulty=difficulty),
        created_ms=now,
        deadline_ms=now + c.MATCH_READY_TTL_MS,
    )
    _register(store, match)
    return match


def queue_entry(store: Store, user_id: str) -> QueueEntry | None:
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'queue':
        return None
    return next((entry for entry in store.queue(presence.key) if entry.profile.user_id == user_id), None)


def queue_leave(store: Store, user_id: str) -> bool:
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'queue':
        return False
    queue = store.queue(presence.key)
    for entry in list(queue):
        if entry.profile.user_id == user_id:
            queue.remove(entry)
            break
    del store.presence[user_id]
    return True


def create_room(
    store: Store,
    profile: Profile,
    format: str,
    now: int,
    mode: str = c.DEFAULT_MODE,
    topic: str = c.DEFAULT_TOPIC,
    difficulty: str = c.DEFAULT_DIFFICULTY,
) -> Match:
    """A friend room: the creator takes the first seat, and others join with the room code."""
    if format not in c.FORMAT_SEATS:
        raise BattleError('bad_format', 'Невідомий формат матчу.')
    if mode not in c.WORLD_MODES:
        raise BattleError('bad_mode', 'Невідомий режим гри.')
    if topic not in c.DUEL_TOPICS:
        raise BattleError('bad_topic', 'Невідома тема дуелі.')
    if difficulty not in c.DIFFICULTIES:
        raise BattleError('bad_difficulty', 'Невідома складність.')
    _ensure_free(store, profile.user_id)
    _ensure_room_capacity(store)
    seed = new_seed()
    match = Match(
        room_code=new_room_code(store),
        seed=seed,
        format=format,
        mode=mode,
        topic=topic,
        difficulty=difficulty,
        origin=Origin.FRIEND,
        host_id=profile.user_id,
        status=Status.WAITING,
        seats=[_seat(profile, c.TEAM_IDS[0])],
        questions=pick_questions(seed, c.ROUNDS, topic=topic, difficulty=difficulty),
        created_ms=now,
        deadline_ms=now + c.FRIEND_ROOM_TTL_MS,
    )
    _register(store, match)
    return match


def join_room(store: Store, profile: Profile, room_code: str, now: int) -> Match:
    _ensure_free(store, profile.user_id)
    room = store.rooms.get(room_code)
    if room is None:
        raise BattleError('not_found', 'Кімнату з таким кодом не знайдено.')
    match = room.match
    if match.origin is not Origin.FRIEND:
        raise BattleError('not_joinable', 'Ця кімната недоступна для входу за кодом.')
    _ensure_waiting(match, now)
    if len(match.seats) >= c.FORMAT_SEATS[match.format]:
        raise BattleError('room_full', 'Кімната вже заповнена.')
    match.seats.append(_seat(profile, _least_crowded_team(match)))
    store.presence[profile.user_id] = Presence('room', match.room_code)
    return match


def _expired(match: Match, now: int) -> bool:
    # The phase task can wake after a command with the same timestamp.
    return match.deadline_ms is not None and now >= match.deadline_ms


def _ensure_waiting(match: Match, now: int) -> None:
    if match.status is not Status.WAITING:
        raise BattleError('not_waiting', 'Матч у цій кімнаті вже розпочато або завершено.')
    if _expired(match, now):
        raise BattleError('expired', 'Час очікування в кімнаті минув.')


def set_ready(store: Store, user_id: str, ready: bool, now: int) -> Match:
    """Sets a seat's readiness; starts the match when the roster and readiness rules hold."""
    match = _room_of(store, user_id)
    _ensure_waiting(match, now)
    seat = match.seat_of(user_id)
    assert seat is not None  # presence and seats are kept in step
    seat.ready = ready
    start_if_ready(match, now)
    return match


def switch_team(store: Store, user_id: str, team_id: str) -> Match:
    _room_of(store, user_id)
    raise BattleError('not_supported', 'Зміна команди недоступна у дуелі 1 на 1.')


def _can_start(match: Match) -> bool:
    if match.status is not Status.WAITING:
        return False
    per_team = c.FORMAT_SEATS[match.format] // 2
    if len(match.seats) != per_team * 2:
        return False
    if any(match.team_size(team_id) != per_team for team_id in c.TEAM_IDS):
        return False
    return all(seat.ready and seat.connected for seat in match.seats)


def start_match(match: Match, now: int) -> None:
    match.status = Status.PLAYING
    match.deadline_ms = None
    for seat in match.seats:
        seat.score = 0
    _start_round(match, 0, now)


def start_if_ready(match: Match, now: int) -> bool:
    """Starts the match when the roster and readiness rules hold. Returns whether it started."""
    if _expired(match, now) or not _can_start(match):
        return False
    start_match(match, now)
    return True


def leave(store: Store, user_id: str, now: int) -> Match | None:
    """A voluntary leave. Waiting rooms drop the seat; a running or failed match is cancelled, unrated."""
    presence = store.presence.get(user_id)
    if presence is None:
        raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
    if presence.kind == 'queue':
        queue_leave(store, user_id)
        return None
    match = _room_of(store, user_id)
    if is_terminal(match):
        store.presence.pop(user_id, None)  # the room is already closing; only this seat's presence remains
        return match
    if match.status is Status.SETTLING:
        raise BattleError('settling', 'Результат зберігається. Зачекайте.')
    if match.status is Status.WAITING and match.origin is Origin.FRIEND:
        _remove_seat(store, match, user_id)
        if not match.seats:
            cancel(match, CancelReason.PLAYER_LEFT)  # an empty room has no one left to wait for
        return match
    cancel(match, CancelReason.PLAYER_LEFT)
    return match


def _remove_seat(store: Store, match: Match, user_id: str) -> None:
    match.seats = [seat for seat in match.seats if seat.user_id != user_id]
    store.presence.pop(user_id, None)
    if match.host_id == user_id and match.seats:
        match.host_id = match.seats[0].user_id


def disconnect(store: Store, user_id: str) -> Match | None:
    """A seated account lost its connection. The seat is held for the reconnect grace period."""
    presence = store.presence.get(user_id)
    if presence is None:
        return None
    if presence.kind == 'queue':
        queue_leave(store, user_id)
        return None
    room = store.rooms.get(presence.key)
    if room is None:
        return None
    seat = room.match.seat_of(user_id)
    if seat is None or not seat.connected:
        return None
    seat.connected = False
    return room.match


def reconnect(store: Store, user_id: str, now: int) -> Match | None:
    """Re-attaches a held seat. A waiting room whose last seat returns with everyone ready starts now."""
    presence = store.presence.get(user_id)
    if presence is None or presence.kind != 'room':
        return None
    room = store.rooms.get(presence.key)
    if room is None:
        return None
    seat = room.match.seat_of(user_id)
    if seat is None:
        return None
    seat.connected = True
    start_if_ready(room.match, now)
    return room.match


def on_grace_expired(store: Store, room_code: str, user_id: str) -> Match | None:
    """Grace ran out. A still-disconnected seat leaves a waiting room, or cancels a running match."""
    room = store.rooms.get(room_code)
    if room is None:
        return None
    match = room.match
    seat = match.seat_of(user_id)
    if seat is None or seat.connected:
        return match  # reconnected in time: nothing to do
    if match.status is Status.WAITING:
        if match.origin is Origin.QUEUE:
            cancel(match, CancelReason.DISCONNECTED)
        else:
            _remove_seat(store, match, user_id)
            if not match.seats:
                cancel(match, CancelReason.PLAYER_LEFT)
        return match
    if match.status is Status.PLAYING:
        cancel(match, CancelReason.DISCONNECTED)
    return match


# --- Rounds ---------------------------------------------------------------------


def _round_ms(match: Match) -> int:
    return c.ROUND_MS_BY_DIFFICULTY.get(match.difficulty, c.ROUND_MS)


def _start_round(match: Match, index: int, now: int) -> None:
    question = match.questions[index]
    order = list(range(len(question.options)))
    random.Random(f'{match.seed}:{index}').shuffle(order)
    choices = tuple((new_token(c.CHOICE_ID_BYTES), question.options[option]) for option in order)
    correct_position = order.index(question.correct)
    match.round = Round(
        id=new_token(c.ROUND_ID_BYTES),
        index=index,
        question=question,
        choices=choices,
        correct_choice_id=choices[correct_position][0],
        deadline_ms=now + _round_ms(match),
    )
    match.phase_seq += 1


def round_bonus(remaining_ms: int, round_ms: int = c.ROUND_MS) -> int:
    """Speed bonus for a correct answer: linear in the time left, rounded to the nearest point."""
    remaining = max(0, min(remaining_ms, round_ms))
    return (c.SPEED_BONUS_MAX * remaining + round_ms // 2) // round_ms


def _open_round(store: Store, user_id: str, round_id: str, now: int) -> tuple[Match, Round]:
    match = _room_of(store, user_id)
    if match.status is not Status.PLAYING or match.round is None:
        raise BattleError('not_playing', 'Раунд зараз не триває.')
    current = match.round
    if current.revealed or current.id != round_id:
        raise BattleError('stale_round', 'Це питання вже закрито.')
    if match.seat_of(user_id) is None:
        raise BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
    if user_id in current.answers:
        raise BattleError('already_answered', 'Ви вже відповіли на це питання.')
    if now >= current.deadline_ms:
        raise BattleError('time_up', 'Час на відповідь минув.')
    return match, current


def use_hint(store: Store, user_id: str, round_id: str, now: int) -> Match:
    """One private hint per player and round, including after a reconnect."""
    match, current = _open_round(store, user_id, round_id, now)
    if user_id not in current.hints:
        distractors = [key for key, _ in current.choices if key != current.correct_choice_id]
        current.hints[user_id] = secrets.choice(distractors)
    return match


def answer(store: Store, user_id: str, round_id: str, choice_id: str, now: int) -> None:
    """Records one accepted answer with the speed bonus and any hint already used."""
    match, current = _open_round(store, user_id, round_id, now)
    if choice_id not in {choice for choice, _ in current.choices}:
        raise BattleError('bad_choice', 'Такої відповіді немає в цьому питанні.')

    correct = choice_id == current.correct_choice_id
    points = c.BASE_POINTS + round_bonus(current.deadline_ms - now, _round_ms(match)) if correct else 0
    if user_id in current.hints:
        points = max(0, points - c.HINT_COST)
    current.answers[user_id] = Answer(choice_id=choice_id, correct=correct, points=points)
    if len(current.answers) == len(match.seats):
        _end_round(match, now)


def _end_round(match: Match, now: int) -> None:
    current = match.round
    assert current is not None
    for seat in match.seats:
        if seat.user_id not in current.answers:
            current.answers[seat.user_id] = Answer(choice_id=None, correct=False, points=0)
    # Points count toward the seat score only at reveal, so live scores show the previous total until then.
    for seat in match.seats:
        seat.score += current.answers[seat.user_id].points
    current.reveal_until_ms = now + c.REVEAL_MS
    match.phase_seq += 1


# --- Timers ---------------------------------------------------------------------


def next_phase_deadline(match: Match) -> int | None:
    """When the current phase must advance on its own, or None when nothing is timed."""
    if match.status is Status.WAITING or match.status is Status.FAILED:
        return match.deadline_ms
    if match.status is Status.PLAYING and match.round is not None:
        current = match.round
        return current.reveal_until_ms if current.revealed else current.deadline_ms
    return None


def on_phase_timer(store: Store, room_code: str, seq: int, now: int) -> Match | None:
    """Advances the phase a timer was armed for. A timer from an earlier phase does nothing."""
    match = room_match(store, room_code)
    if match is None or match.phase_seq != seq:
        return None
    if match.status is Status.WAITING and match.deadline_ms is not None and now >= match.deadline_ms:
        reason = CancelReason.NOT_READY if match.origin is Origin.QUEUE else CancelReason.EXPIRED
        cancel(match, reason)
    elif match.status is Status.PLAYING and match.round is not None:
        current = match.round
        if not current.revealed and now >= current.deadline_ms:
            _end_round(match, now)
        elif current.revealed and current.reveal_until_ms is not None and now >= current.reveal_until_ms:
            if current.index + 1 < c.ROUNDS:
                _start_round(match, current.index + 1, now)
            else:
                begin_settlement(match)
    elif match.status is Status.FAILED and match.deadline_ms is not None and now >= match.deadline_ms:
        cancel(match, CancelReason.SETTLE_EXPIRED)
    return match


# --- Terminal transitions -------------------------------------------------------


def cancel(match: Match, reason: CancelReason) -> None:
    """Terminal and unrated. Presence is released by `release` after the final broadcast."""
    match.status = Status.CANCELLED
    match.cancel_reason = reason.value
    match.deadline_ms = None
    match.phase_seq += 1


def begin_settlement(match: Match) -> None:
    """Final scores are fixed; the database write starts now. Commands are rejected until it settles."""
    match.status = Status.SETTLING
    match.deadline_ms = None
    match.phase_seq += 1


def retry_settlement(store: Store, user_id: str, now: int) -> Match:
    match = _room_of(store, user_id)
    if match.status is not Status.FAILED:
        raise BattleError('not_failed', 'Повторити збереження можна лише після помилки.')
    if _expired(match, now):
        raise BattleError('expired', 'Час для повторного збереження минув.')
    begin_settlement(match)
    return match


def mark_settled(match: Match, seats: list[SeatResult], winner_team_id: str | None) -> None:
    match.result = Result(
        winner_team_id=winner_team_id,
        team_scores={team_id: match.team_score(team_id) for team_id in c.TEAM_IDS},
        seats=tuple(seats),
    )
    match.status = Status.FINISHED
    match.deadline_ms = None
    match.phase_seq += 1


def mark_failed(match: Match, now: int) -> None:
    match.status = Status.FAILED
    match.deadline_ms = now + c.FAILED_TTL_MS
    match.phase_seq += 1


def winner_of(match: Match) -> str | None:
    """Team with the highest total; None for a draw."""
    totals = {team_id: match.team_score(team_id) for team_id in c.TEAM_IDS}
    best = max(totals.values())
    leaders = [team_id for team_id, total in totals.items() if total == best]
    return leaders[0] if len(leaders) == 1 else None


def release(store: Store, match: Match) -> Room | None:
    """Drops a terminal room and the presence of its seats. Returns the removed room for final cleanup."""
    room = store.rooms.pop(match.room_code, None)
    for seat in match.seats:
        presence = store.presence.get(seat.user_id)
        if presence is not None and presence.kind == 'room' and presence.key == match.room_code:
            del store.presence[seat.user_id]
    return room
