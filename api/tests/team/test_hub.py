"""The battle hub against real Postgres and controlled phase timers.

The WebSocket and phase clock are controlled. Each test gets a fresh database (see tests/database.py)
and an isolated in-memory store.
"""

import asyncio
import json
from collections.abc import AsyncIterator, Callable
from typing import Any
from uuid import UUID, uuid4

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.auth import service as auth_service
from src.auth.schemas import RegisterRequest
from src.database.models.ratings import OnlineRating, TeamMatch, TeamMatchParticipant
from src.ratings.constants import START_RATING
from src.team import constants as c
from src.team import hub as hub_module
from src.team import service as team_service
from src.team.domain import Round
from src.team.hub import Connection, Hub
from src.team.protocol import (
    CreateRoom,
    JoinRoom,
    LeaveRoom,
    QueueJoin,
    QueueLeave,
    Resume,
    RetrySettlement,
    SetReady,
    SubmitAnswer,
)
from src.team.repo import Store


class FakeWs:
    """Records every frame the hub sends and how the socket was closed."""

    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.closed_with: int | None = None

    async def send_json(self, data: object) -> None:
        self.sent.append(json.loads(json.dumps(data)))

    async def close(self, code: int = 1000) -> None:
        self.closed_with = code


class Player:
    """One signed-in browser: its own socket, its own frames."""

    def __init__(self, hub: Hub, user_id: str, token: str) -> None:
        self.hub = hub
        self.user_id = user_id
        self.token = token
        self.ws = FakeWs()
        self.conn = Connection(self.ws, token)  # type: ignore[arg-type]

    async def hello(self) -> None:
        account = await self.hub.account(self.token)
        assert account is not None
        await self.hub.hello(self.conn, account)

    async def send(self, command: object) -> None:
        account = await self.hub.account(self.token)
        assert account is not None
        await self.hub.handle(self.conn, account, command)  # type: ignore[arg-type]

    def reconnect(self, hub: Hub) -> None:
        """A new socket with the same session token, as after a dropped connection or an API restart."""
        self.hub = hub
        self.ws = FakeWs()
        self.conn = Connection(self.ws, self.token)  # type: ignore[arg-type]

    def battle(self) -> dict[str, Any] | None:
        """The last battle frame sent; None when the last one cleared the view."""
        frames = [frame['battle'] for frame in self.ws.sent if frame.get('type') == 'battle']
        return frames[-1] if frames else None

    def view(self) -> dict[str, Any]:
        battle = self.battle()
        assert battle is not None, 'expected a battle view'
        return battle

    def status(self) -> str | None:
        battle = self.battle()
        return battle['status'] if battle is not None else None

    def errors(self) -> list[str]:
        return [frame['code'] for frame in self.ws.sent if frame.get('type') == 'error']


class PhaseClock:
    def __init__(self) -> None:
        self.now = 1_000_000
        self.changed = asyncio.Event()

    async def sleep_until(self, deadline: int) -> None:
        while self.now < deadline:
            self.changed.clear()
            await self.changed.wait()

    async def advance_to(self, deadline: int, task: asyncio.Task[None]) -> None:
        assert deadline >= self.now
        self.now = deadline
        self.changed.set()
        await task


class ClockedStore(Store):
    clock: PhaseClock


@pytest.fixture
def fast_clock(monkeypatch: pytest.MonkeyPatch) -> PhaseClock:
    clock = PhaseClock()
    monkeypatch.setattr(hub_module, 'now_ms', lambda: clock.now)
    monkeypatch.setattr(hub_module, '_sleep_until', clock.sleep_until)
    monkeypatch.setattr(c, 'REVEAL_MS', 20)
    monkeypatch.setattr(c, 'RECONNECT_GRACE_MS', 60_000)
    return clock


@pytest.fixture
async def hubs() -> AsyncIterator[list[Hub]]:
    created: list[Hub] = []
    yield created
    for hub in created:
        await crash(hub)


@pytest.fixture
def new_hub(
    hubs: list[Hub], sessionmaker: async_sessionmaker[AsyncSession], fast_clock: PhaseClock
) -> Callable[[], Hub]:
    def make() -> Hub:
        store = ClockedStore()
        store.clock = fast_clock
        hub = Hub(sessionmaker, store)
        hubs.append(hub)
        return hub

    return make


async def crash(hub: Hub) -> None:
    """The process dies: every timer stops, nothing is persisted, the in-memory store is gone."""
    tasks = list(hub.queue_tasks.values())
    for room in hub.store.rooms.values():
        tasks.extend(room.tasks.values())
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    hub.queue_tasks.clear()
    hub.store.rooms.clear()


async def make_account(sessionmaker: async_sessionmaker[AsyncSession], callsign: str) -> tuple[str, str]:
    async with sessionmaker() as session:
        user, token = await auth_service.register(
            session,
            RegisterRequest.model_validate(
                {'username': f'battle{uuid4().hex[:10]}', 'password': uuid4().hex, 'callsign': callsign}
            ),
        )
    return str(user.id), token


async def player(hub: Hub, sessionmaker: async_sessionmaker[AsyncSession], callsign: str) -> Player:
    user_id, token = await make_account(sessionmaker, callsign)
    signed_in = Player(hub, user_id, token)
    await signed_in.hello()
    return signed_in


UNTIL_TIMEOUT_S = 5.0


async def until(predicate: Callable[[], bool]) -> None:
    loop = asyncio.get_running_loop()
    deadline = loop.time() + UNTIL_TIMEOUT_S
    while not predicate():
        assert loop.time() < deadline, 'timed out waiting for the battle to progress'
        await asyncio.sleep(0.01)


async def counts(sessionmaker: async_sessionmaker[AsyncSession]) -> tuple[int, int]:
    async with sessionmaker() as session:
        matches = await session.scalar(select(func.count()).select_from(TeamMatch))
        participants = await session.scalar(select(func.count()).select_from(TeamMatchParticipant))
    return int(matches or 0), int(participants or 0)


async def rating_points(sessionmaker: async_sessionmaker[AsyncSession], user_id: str) -> int | None:
    async with sessionmaker() as session:
        return await session.scalar(
            select(OnlineRating.rating_points).where(OnlineRating.user_id == UUID(user_id))
        )


async def open_round(store: Store, room_code: str, index: int) -> Round:
    """Waits until round `index` accepts answers, i.e. the previous reveal has closed."""
    room = store.rooms[room_code]
    previous = room.match.round
    if previous is not None and previous.revealed and previous.index < index:
        assert previous.reveal_until_ms is not None
        assert isinstance(store, ClockedStore)
        await store.clock.advance_to(previous.reveal_until_ms, room.tasks['phase'])

    def open_now() -> bool:
        room = store.rooms.get(room_code)
        current = room.match.round if room is not None else None
        return current is not None and current.index == index and not current.revealed

    await until(open_now)
    current = store.rooms[room_code].match.round
    assert current is not None
    return current


def choice_for(current: Round, correct: bool) -> str:
    if correct:
        return current.correct_choice_id
    return next(choice_id for choice_id, _ in current.choices if choice_id != current.correct_choice_id)


async def play_round(
    a: Player, b: Player, store: Store, room_code: str, index: int, *, a_correct: bool, b_correct: bool
) -> None:
    current = await open_round(store, room_code, index)
    await a.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, a_correct)))
    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, b_correct)))


async def play_match(a: Player, b: Player, store: Store, room_code: str) -> None:
    """Every round: `a` answers correctly, `b` answers wrong, so `a`'s team wins."""
    for index in range(c.ROUNDS):
        await play_round(a, b, store, room_code, index, a_correct=True, b_correct=False)
    room = store.rooms[room_code]
    current = room.match.round
    assert current is not None and current.reveal_until_ms is not None
    assert isinstance(store, ClockedStore)
    await store.clock.advance_to(current.reveal_until_ms, room.tasks['phase'])


async def duel(hub: Hub, sessionmaker: async_sessionmaker[AsyncSession]) -> tuple[Player, Player, str]:
    """Two strangers matched through the queue, both ready, round one open."""
    a = await player(hub, sessionmaker, 'Альфа')
    b = await player(hub, sessionmaker, 'Бета')
    await a.send(QueueJoin(format='duel'))
    queued = a.ws.sent[-1]
    assert queued['type'] == 'queue' and queued['queue']['format'] == 'duel'
    await b.send(QueueJoin(format='duel'))
    code = a.view()['roomCode']
    assert b.view()['roomCode'] == code
    await a.send(SetReady(ready=True))
    await b.send(SetReady(ready=True))
    assert a.status() == 'playing' and b.status() == 'playing'
    return a, b, code


# --- Identity ------------------------------------------------------------------


async def test_session_token_resolves_to_its_account_only_while_live(
    new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    user_id, token = await make_account(sessionmaker, 'Альфа')
    account = await hub.account(token)
    assert account is not None
    assert (account.user_id, account.callsign, account.rating_points) == (user_id, 'Альфа', START_RATING)
    assert await hub.account(None) is None
    assert await hub.account('not-a-real-token') is None


async def test_logged_out_session_stops_resolving(
    new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    _, token = await make_account(sessionmaker, 'Альфа')
    assert await hub.account(token) is not None
    async with sessionmaker() as session:
        await auth_service.logout(session, token)
    assert await hub.account(token) is None


# --- Stranger duel and settlement ----------------------------------------------------


async def test_stranger_duel_plays_all_rounds_and_settles_once(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    a_seat, b_seat = a.view()['youSeatIndex'], b.view()['youSeatIndex']
    assert sorted((a_seat, b_seat)) == [0, 1]
    assert a.view()['seats'][a_seat]['isYou'] is True
    assert a.view()['seats'][b_seat]['isYou'] is False
    assert a.user_id not in json.dumps(b.ws.sent) and b.user_id not in json.dumps(a.ws.sent)

    await play_match(a, b, hub.store, code)
    await until(lambda: code not in hub.store.rooms)

    final = a.view()
    assert final['status'] == 'finished'
    assert final['result']['winnerTeamId'] == final['seats'][a_seat]['teamId']
    deltas = {seat['seatIndex']: seat['ratingDelta'] for seat in final['result']['seats']}
    assert deltas == {a_seat: 35, b_seat: -15}
    assert await counts(sessionmaker) == (1, 2)
    assert await rating_points(sessionmaker, a.user_id) == START_RATING + 35
    assert await rating_points(sessionmaker, b.user_id) == START_RATING - 15
    assert hub.store.presence == {}

    # The seats were released at finish; leaving the finished match must still clear the client's view.
    await a.send(LeaveRoom())
    assert a.battle() is None
    assert a.errors() == []


async def test_round_views_hide_the_correct_choice_until_reveal(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    assert a.view()['round']['correctChoiceId'] is None
    assert b.view()['round']['correctChoiceId'] is None

    await a.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))
    open_view = a.view()['round']
    assert open_view['revealed'] is False and open_view['correctChoiceId'] is None
    assert open_view['myChoiceId'] == current.correct_choice_id
    b_round = b.view()['round']
    assert b_round['seatAnswers'][a.view()['youSeatIndex']]['answered'] is True
    assert b_round['myChoiceId'] is None

    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, correct=False)))
    revealed = a.view()
    assert revealed['round']['revealed'] is True
    assert revealed['round']['correctChoiceId'] == current.correct_choice_id
    assert revealed['seats'][revealed['youSeatIndex']]['score'] >= c.BASE_POINTS


async def test_invalid_stale_and_foreign_actions_are_rejected(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, _, code = await duel(hub, sessionmaker)
    outsider = await player(hub, sessionmaker, 'Сторонній')
    current = await open_round(hub.store, code, 0)

    await a.send(SubmitAnswer(round_id='not-this-round', choice_id=current.correct_choice_id))
    await a.send(SubmitAnswer(round_id=current.id, choice_id='not-a-choice'))
    await a.send(SetReady(ready=False))
    await outsider.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))

    assert a.errors() == ['stale_round', 'bad_choice', 'not_waiting']
    assert outsider.errors() == ['not_in_room']
    assert current.answers == {}


async def test_duplicate_answers_from_one_seat_count_once(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    command = SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id)
    await asyncio.gather(a.send(command), a.send(command), a.send(command))
    assert a.errors().count('already_answered') == 2
    points = current.answers[a.user_id].points
    assert points >= c.BASE_POINTS
    a_seat = a.view()['youSeatIndex']
    assert a.view()['seats'][a_seat]['score'] == 0  # counted at reveal, not when the answer lands
    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, correct=False)))
    assert a.view()['seats'][a_seat]['score'] == points


async def test_live_scores_stay_at_the_previous_total_until_the_round_reveals(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    """Each seat's wire view: live scores exclude an open round's points until it reveals."""
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = await open_round(hub.store, code, 0)
    # Database or scheduler work may take longer than the old real-time test deadline.
    monkeypatch.setattr(hub_module, 'time', lambda: (fast_clock.now + 21_000) / 1000)
    await a.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))
    for viewer in (a, b):
        open_view = viewer.view()
        assert [seat['score'] for seat in open_view['seats']] == [0, 0]
        assert [team['score'] for team in open_view['teams']] == [0, 0]

    await b.send(SubmitAnswer(round_id=current.id, choice_id=choice_for(current, correct=False)))
    a_seat = a.view()['youSeatIndex']
    for viewer in (a, b):
        revealed = viewer.view()
        assert revealed['round']['revealed'] is True
        assert revealed['seats'][a_seat]['score'] == current.answers[a.user_id].points > 0
        a_team = revealed['seats'][a_seat]['teamId']
        team = next(team for team in revealed['teams'] if team['id'] == a_team)
        assert team['score'] == revealed['seats'][a_seat]['score']


async def test_voluntary_leave_during_play_cancels_unrated_and_clears_the_leaver(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await a.send(LeaveRoom())
    assert b.view()['status'] == 'cancelled'
    assert b.view()['cancelReason'] == 'player_left'
    # The leaver's last frames end on the empty view, after any closing broadcast.
    assert a.ws.sent[-2:] == [{'type': 'battle', 'battle': None}, {'type': 'queue', 'queue': None}]
    assert code not in hub.store.rooms and hub.store.presence == {}
    assert await counts(sessionmaker) == (0, 0)


# --- Friend rooms and team format ------------------------------------------------------


async def test_friend_duel_starts_only_when_both_are_ready(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    host = await player(hub, sessionmaker, 'Господар')
    guest = await player(hub, sessionmaker, 'Гість')
    await host.send(CreateRoom(format='duel'))
    code = host.view()['roomCode']
    await guest.send(JoinRoom(code=code))
    assert len(guest.view()['seats']) == 2
    await host.send(SetReady(ready=True))
    assert host.status() == 'waiting'
    await guest.send(SetReady(ready=True))
    assert host.status() == 'playing'
    assert guest.status() == 'playing'


async def test_friend_room_drops_a_leaver_before_the_match_starts(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    host = await player(hub, sessionmaker, 'Господар')
    guest = await player(hub, sessionmaker, 'Гість')
    await host.send(CreateRoom(format='duel'))
    code = host.view()['roomCode']
    await guest.send(JoinRoom(code=code))
    await guest.send(LeaveRoom())
    assert len(host.view()['seats']) == 1
    assert guest.user_id not in hub.store.presence
    assert host.status() == 'waiting'


async def test_two_versus_two_starts_only_when_all_four_are_ready(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    players = [await player(hub, sessionmaker, f'Гравець {index}') for index in range(4)]
    await players[0].send(CreateRoom(format='team2v2'))
    code = players[0].view()['roomCode']
    for joiner in players[1:]:
        await joiner.send(JoinRoom(code=code))
    assert [seat['teamId'] for seat in players[0].view()['seats']] == ['alpha', 'omega', 'alpha', 'omega']
    assert [team['seatCount'] for team in players[0].view()['teams']] == [2, 2]

    for ready_player in players[:3]:
        await ready_player.send(SetReady(ready=True))
    assert players[0].status() == 'waiting'
    await players[3].send(SetReady(ready=True))
    assert players[0].status() == 'playing'


async def test_unknown_room_code_and_actions_outside_a_room_are_stable_errors(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    lonely = await player(hub, sessionmaker, 'Самотній')
    await lonely.send(JoinRoom(code='ZZZZZZ'))
    await lonely.send(SetReady(ready=True))
    assert lonely.errors() == ['not_found', 'not_in_room']


# --- Queue ----------------------------------------------------------------------------


async def test_leaving_the_queue_clears_it_and_its_expiry(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    waiting = await player(hub, sessionmaker, 'Альфа')
    await waiting.send(QueueJoin(format='duel'))
    assert waiting.user_id in hub.queue_tasks
    await waiting.send(QueueLeave())
    assert waiting.user_id not in hub.queue_tasks
    assert waiting.user_id not in hub.store.presence
    assert waiting.ws.sent[-1] == {'type': 'queue', 'queue': None}


async def test_queue_entries_expire_on_their_own(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'QUEUE_TTL_MS', 60)
    hub = new_hub()
    waiting = await player(hub, sessionmaker, 'Альфа')
    await waiting.send(QueueJoin(format='duel'))
    entry = hub.store.queue('duel')[0]
    await fast_clock.advance_to(entry.expires_ms, hub.queue_tasks[waiting.user_id])
    await until(lambda: waiting.user_id not in hub.store.presence)
    assert waiting.ws.sent[-1] == {'type': 'queue', 'queue': None, 'reason': 'expired'}


# --- Reconnect, grace and restart ------------------------------------------------------


async def test_reconnect_restores_the_same_slot_round_and_own_answer(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    # Keep the phase clock fixed while database and socket operations are awaited.
    # Explicitly release the phase timer only after reconnect has been checked.
    clock = 1_000_000
    release = asyncio.Event()

    async def controlled_sleep(_at_ms: int) -> None:
        await release.wait()

    monkeypatch.setattr(hub_module, 'now_ms', lambda: clock)
    monkeypatch.setattr(hub_module, '_sleep_until', controlled_sleep)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    current = hub.store.rooms[code].match.round
    assert current is not None and current.index == 0 and not current.revealed
    await a.send(SubmitAnswer(round_id=current.id, choice_id=current.correct_choice_id))
    before = a.view()

    await hub.close(a.conn)
    assert b.view()['seats'][before['youSeatIndex']]['connected'] is False

    a.reconnect(hub)
    await a.hello()
    after = a.view()
    assert after['youSeatIndex'] == before['youSeatIndex']
    assert after['round']['id'] == current.id
    assert after['round']['myChoiceId'] == current.correct_choice_id
    assert after['seats'][before['youSeatIndex']]['connected'] is True
    assert b.view()['seats'][before['youSeatIndex']]['connected'] is True

    # Advancing the same clock to the deadline exercises the real timer transition.
    phase_timer = hub.store.rooms[code].tasks['phase']
    clock = current.deadline_ms
    release.set()
    await phase_timer
    assert a.view()['round']['id'] == current.id
    assert a.view()['round']['revealed'] is True


@pytest.mark.parametrize('origin', ['queue', 'friend'])
async def test_last_ready_seat_returning_starts_the_match_at_once(
    origin: str,
    fast_clock: PhaseClock,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    """A ready match waits while one seat is away; the seat's return starts it at once."""
    hub = new_hub()
    stays = await player(hub, sessionmaker, 'Альфа')
    leaves_and_returns = await player(hub, sessionmaker, 'Бета')
    if origin == 'queue':
        await stays.send(QueueJoin(format='duel'))
        await leaves_and_returns.send(QueueJoin(format='duel'))
    else:
        await stays.send(CreateRoom(format='duel'))
        await leaves_and_returns.send(JoinRoom(code=stays.view()['roomCode']))
    code = stays.view()['roomCode']

    await leaves_and_returns.send(SetReady(ready=True))
    await hub.close(leaves_and_returns.conn)
    await stays.send(SetReady(ready=True))
    assert stays.status() == 'waiting'  # ready, but one seat has no connection

    leaves_and_returns.reconnect(hub)
    await leaves_and_returns.hello()
    assert stays.status() == 'playing'
    assert leaves_and_returns.status() == 'playing'
    assert leaves_and_returns.view()['round']['index'] == 0
    assert code in hub.store.rooms


async def test_failed_resume_lookup_closes_for_a_retry(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    hub = new_hub()
    a = await player(hub, sessionmaker, 'Альфа')

    async def broken(*args: object, **kwargs: object) -> None:
        raise RuntimeError('database is down')

    monkeypatch.setattr(hub_module, 'load_settled_battle', broken)
    await a.send(Resume(room_code='ABCDEF', seed=7))
    assert a.errors() == ['internal']
    assert a.ws.closed_with == hub_module.WS_TRY_AGAIN
    assert a.conn.closed is True


async def test_grace_expiry_cancels_the_match_unrated(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'RECONNECT_GRACE_MS', 80)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await hub.close(a.conn)
    await until(lambda: code not in hub.store.rooms)
    assert b.view()['status'] == 'cancelled'
    assert b.view()['cancelReason'] == 'disconnected'
    assert await counts(sessionmaker) == (0, 0)
    assert await rating_points(sessionmaker, a.user_id) is None


async def test_grace_expiry_during_settlement_does_not_settle_twice(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'RECONNECT_GRACE_MS', 30)
    real = hub_module.record_ranked_match
    gate = asyncio.Event()
    calls: list[object] = []

    async def gated(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        calls.append(battle)
        await gate.wait()
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', gated)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'settling')
    await hub.close(a.conn)
    grace_key = f'grace:{a.user_id}'
    # Wait for this seat's grace timer to fire (it removes its own key), not for a fixed delay.
    await until(lambda: grace_key not in hub.store.rooms[code].tasks)
    assert len(calls) == 1
    assert b.status() == 'settling'

    gate.set()
    await until(lambda: code not in hub.store.rooms)
    assert len(calls) == 1
    assert b.view()['status'] == 'finished'


async def test_reconnect_during_settlement_keeps_the_write_and_releases_seats(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    real = hub_module.record_ranked_match
    entered = asyncio.Event()
    gate = asyncio.Event()
    calls: list[object] = []

    async def gated(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        calls.append(battle)
        entered.set()
        await gate.wait()
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', gated)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await entered.wait()
    await hub.close(a.conn)
    a.reconnect(hub)
    await a.hello()
    assert a.status() == 'settling'
    assert not hub.store.rooms[code].tasks['settlement'].done()
    gate.set()
    await until(lambda: code not in hub.store.rooms)
    assert a.status() == b.status() == 'finished'
    assert len(calls) == 1
    assert await counts(sessionmaker) == (1, 2)
    assert a.user_id not in hub.store.presence and b.user_id not in hub.store.presence


async def test_restart_before_commit_is_lost_unrated_and_the_next_match_is_playable(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(team_service, 'new_room_code', lambda _store: 'ABCDEF')
    old = new_hub()
    a, b, code = await duel(old, sessionmaker)
    seed = old.store.rooms[code].match.seed
    await crash(old)  # the API process dies mid-match

    fresh = new_hub()
    a.reconnect(fresh)
    await a.hello()
    await a.send(Resume(room_code=code, seed=seed))
    assert a.view()['status'] == 'cancelled'
    assert a.view()['cancelReason'] == 'lost'
    assert await counts(sessionmaker) == (0, 0)

    b.reconnect(fresh)
    await b.hello()
    await a.send(QueueJoin(format='duel'))
    await b.send(QueueJoin(format='duel'))
    next_code = a.view()['roomCode']
    assert next_code == code
    await a.send(SetReady(ready=True))
    await b.send(SetReady(ready=True))
    assert a.status() == 'playing'
    await play_round(a, b, fresh.store, next_code, 0, a_correct=True, b_correct=True)
    assert a.view()['round']['revealed'] is True


async def test_restart_after_commit_rehydrates_the_outcome_for_participants_only(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    old = new_hub()
    a, b, code = await duel(old, sessionmaker)
    seed = old.store.rooms[code].match.seed
    await play_match(a, b, old.store, code)
    await until(lambda: code not in old.store.rooms)
    await crash(old)

    fresh = new_hub()
    a.reconnect(fresh)
    await a.hello()
    await a.send(Resume(room_code=code, seed=seed))
    stored = a.view()
    assert stored['status'] == 'finished'
    assert stored['result']['winnerTeamId'] == stored['seats'][stored['youSeatIndex']]['teamId']
    assert sorted(seat['ratingDelta'] for seat in stored['result']['seats']) == [-15, 35]

    stranger = await player(fresh, sessionmaker, 'Сторонній')
    await stranger.send(Resume(room_code=code, seed=seed))
    assert stranger.view()['cancelReason'] == 'lost'
    assert stranger.view()['result'] is None

    b.reconnect(fresh)
    await b.hello()
    await b.send(Resume(room_code=code, seed=seed + 1))  # a wrong seed never matches a committed battle
    assert b.view()['cancelReason'] == 'lost'


# --- Settlement failures -------------------------------------------------------------


async def test_settlement_failure_is_retryable_and_never_reported_as_rated(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    real = hub_module.record_ranked_match
    attempts: list[int] = []

    async def flaky(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        attempts.append(1)
        if len(attempts) == 1:
            raise RuntimeError('database unavailable')
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', flaky)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'failed')
    assert a.view()['settleRetryable'] is True
    assert a.view()['result'] is None
    assert await counts(sessionmaker) == (0, 0)
    assert await rating_points(sessionmaker, a.user_id) is None

    await a.send(RetrySettlement())
    await until(lambda: a.status() == 'finished')
    assert a.status() == 'finished'
    assert len(attempts) == 2
    assert await counts(sessionmaker) == (1, 2)
    assert await rating_points(sessionmaker, a.user_id) == START_RATING + 35


async def test_settlement_that_does_not_answer_in_time_becomes_retryable(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    monkeypatch.setattr(c, 'SETTLE_TIMEOUT_MS', 60)

    async def hangs(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        await asyncio.sleep(30)
        return None

    monkeypatch.setattr(hub_module, 'record_ranked_match', hangs)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'failed')
    assert a.view()['settleRetryable'] is True
    assert await counts(sessionmaker) == (0, 0)


async def test_commands_while_settling_are_rejected_until_the_write_resolves(
    fast_clock: PhaseClock,
    monkeypatch: pytest.MonkeyPatch,
    new_hub: Callable[[], Hub],
    sessionmaker: async_sessionmaker[AsyncSession],
) -> None:
    real = hub_module.record_ranked_match
    gate = asyncio.Event()

    async def gated(sm: async_sessionmaker[AsyncSession], battle: object) -> object:
        await gate.wait()
        return await real(sm, battle)  # type: ignore[arg-type]

    monkeypatch.setattr(hub_module, 'record_ranked_match', gated)
    hub = new_hub()
    a, b, code = await duel(hub, sessionmaker)
    await play_match(a, b, hub.store, code)
    await until(lambda: a.status() == 'settling')

    await a.send(RetrySettlement())
    await a.send(LeaveRoom())
    await a.send(SubmitAnswer(round_id='x', choice_id='y'))
    assert a.errors() == ['not_failed', 'settling', 'not_playing']

    gate.set()
    await until(lambda: code not in hub.store.rooms)
    assert a.status() == 'finished'
    assert await counts(sessionmaker) == (1, 2)


async def test_superseded_socket_is_closed_and_its_late_close_is_ignored(
    fast_clock: PhaseClock, new_hub: Callable[[], Hub], sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    hub = new_hub()
    a, b, _ = await duel(hub, sessionmaker)
    newer = Player(hub, a.user_id, a.token)
    await newer.hello()
    assert a.ws.closed_with == hub_module.WS_REPLACED
    await hub.close(a.conn)  # the old socket's close handler runs late
    assert hub.connections[a.user_id] is newer.conn
    assert b.view()['seats'][a.view()['youSeatIndex']]['connected'] is True
