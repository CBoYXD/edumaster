"""Battle orchestration: live connections, command handling, timers, publishing and the one settlement write.

Rules live in `service.py`; this module decides when time passes and what each signed-in connection hears.
Every state change is published to the seats it affects. Every timer belongs to a room or a queue entry and is
cancelled when that room or entry reaches a terminal state, so nothing outlives its match.

Concurrency: all transitions run on one event loop. A transition is synchronous and never awaits, so a command
and a timer cannot interleave inside one. Awaits happen only for sends and for the Postgres settlement, and a
settling room rejects further commands until that write resolves.
"""

import asyncio
import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from time import time
from typing import Any
from uuid import UUID

from fastapi import WebSocket
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from starlette.websockets import WebSocketDisconnect

from src.auth.service import hash_token
from src.database.models.ratings import OnlineRating
from src.database.models.users import User, UserSession
from src.ratings.constants import DRAW_TEAM_NAME, START_RATING
from src.ratings.schemas import RankedBattle, RankedSeat, SettledBattle
from src.ratings.service import load_settled_battle, record_ranked_match
from src.team import constants as c
from src.team import service
from src.team.domain import Match, Profile, SeatResult, Status
from src.team.protocol import (
    Command as CommandType,
)
from src.team.protocol import (
    CreateRoom,
    Hello,
    JoinRoom,
    LeaveRoom,
    QueueJoin,
    QueueLeave,
    Resume,
    RetrySettlement,
    SetReady,
    SubmitAnswer,
    SwitchTeam,
    UseHint,
)
from src.team.repo import Room, Store
from src.team.schemas import battle_view, lost_battle_view, queue_view, stored_battle_view

logger = logging.getLogger(__name__)

WS_POLICY_VIOLATION = 1008
WS_TRY_AGAIN = 1013  # a transient server failure: the client reconnects and says hello again
WS_REPLACED = 4000


def now_ms() -> int:
    return int(time() * 1000)


async def _sleep_until(at_ms: int) -> None:
    """Sleeps until a wall-clock deadline; returns only after it has passed, even on early wakeups."""
    while (remaining := at_ms - now_ms()) > 0:  # noqa: ASYNC110 - wall-clock deadline, re-checked each pass
        await asyncio.sleep(remaining / 1000)


@dataclass(frozen=True)
class Account:
    """The signed-in account behind a connection, read fresh for every command."""

    user_id: str
    callsign: str
    rating_points: int

    def profile(self) -> Profile:
        tier_key, tier_name = service.tier_for(self.rating_points)
        return Profile(
            user_id=self.user_id,
            callsign=self.callsign,
            rating_points=self.rating_points,
            tier_key=tier_key,
            tier_name=tier_name,
        )


class Connection:
    """One WebSocket. `user_id` is set once the session has been verified by `hello`."""

    def __init__(self, ws: WebSocket, token: str | None) -> None:
        self.ws = ws
        self.token = token
        self.user_id: str | None = None
        self.closed = False  # set once the server has asked the socket to close

    async def send_json(self, data: object) -> None:
        try:
            await self.ws.send_json(data)
        except RuntimeError, WebSocketDisconnect:
            pass  # The peer is gone; its close path releases the seat.

    async def error(self, code: str, message: str) -> None:
        await self.send_json({'type': 'error', 'code': code, 'message': message})

    async def close(self, code: int) -> None:
        self.closed = True
        try:
            await self.ws.close(code=code)
        except RuntimeError, WebSocketDisconnect:
            pass


class Hub:
    def __init__(self, sessionmaker: async_sessionmaker[AsyncSession], store: Store | None = None) -> None:
        self.sessionmaker = sessionmaker
        self.store = store or Store()
        # The latest live connection per account. A stale connection's close must not remove a newer one.
        self.connections: dict[str, Connection] = {}
        self.queue_tasks: dict[str, asyncio.Task[None]] = {}

    # --- Identity -----------------------------------------------------------------

    async def account(self, token: str | None) -> Account | None:
        """The account of a live session token, or None. Expired and logged-out sessions yield None."""
        if not token:
            return None
        async with self.sessionmaker() as session:
            return await _load_account(session, token)

    # --- Connection lifecycle -------------------------------------------------------

    async def hello(self, conn: Connection, account: Account) -> None:
        previous = self.connections.get(account.user_id)
        conn.user_id = account.user_id
        self.connections[account.user_id] = conn
        if previous is not None and previous is not conn:
            await previous.close(WS_REPLACED)

        # Reattaching may start the match (the last seat back, everyone ready), so it runs before
        # the state is sent.
        match = service.reconnect(self.store, account.user_id, now_ms())
        if match is not None:
            self._cancel_grace(match.room_code, account.user_id)
        # Greet first, then this seat's own state; the other seats hear that it is back.
        await conn.send_json({'type': 'welcome', 'callsign': account.callsign})
        await self._send_state(conn, account.user_id)
        if match is not None:
            await self._publish(match, skip=account.user_id)
            room = self.store.rooms.get(match.room_code)
            if room is not None:
                self._arm(room)

    async def close(self, conn: Connection) -> None:
        user_id = conn.user_id
        if user_id is None or self.connections.get(user_id) is not conn:
            return  # never verified, or already replaced by a newer connection
        del self.connections[user_id]
        presence = self.store.presence.get(user_id)
        if presence is None:
            return
        if presence.kind == 'queue':
            self._drop_queue_task(user_id)
            service.queue_leave(self.store, user_id)
            return
        match = service.disconnect(self.store, user_id)
        if match is None:
            return
        room = self.store.rooms.get(match.room_code)
        if room is not None:
            self._arm_grace(room, user_id)
        await self._publish(match)

    # --- Commands ---------------------------------------------------------------------

    async def handle(self, conn: Connection, account: Account, command: CommandType) -> None:
        now = now_ms()
        try:
            await self._dispatch(conn, account, command, now)
        except service.BattleError as error:
            await conn.error(error.code, error.message)
        except Exception:
            # Unexpected failures (e.g. a storage read) must not drop the socket or touch rating state.
            logger.exception('Battle command %s failed', type(command).__name__)
            await conn.error('internal', 'Внутрішня помилка сервера. Спробуйте ще раз.')

    async def _dispatch(self, conn: Connection, account: Account, command: CommandType, now: int) -> None:
        user_id = account.user_id
        match command:
            case QueueJoin(format=format, mode=mode, topic=topic, difficulty=difficulty):
                formed = service.queue_join(
                    self.store,
                    account.profile(),
                    format,
                    now,
                    mode=mode,
                    topic=topic,
                    difficulty=difficulty,
                )
                if formed is None:
                    entry = service.queue_entry(self.store, user_id)
                    assert entry is not None
                    self._arm_queue_expiry(user_id, entry.expires_ms)
                    await conn.send_json(
                        self._queue_message(format, mode, topic, difficulty, entry.expires_ms, now)
                    )
                    return
                for seat in formed.seats:
                    self._drop_queue_task(seat.user_id)
                self._arm(self._room(formed))
                await self._publish(formed)
            case QueueLeave():
                self._drop_queue_task(user_id)
                service.queue_leave(self.store, user_id)
                await conn.send_json({'type': 'queue', 'queue': None})
            case CreateRoom(format=format, mode=mode, topic=topic, difficulty=difficulty):
                match = service.create_room(
                    self.store,
                    account.profile(),
                    format,
                    now,
                    mode=mode,
                    topic=topic,
                    difficulty=difficulty,
                )
                self._arm(self._room(match))
                await self._publish(match)
            case JoinRoom(code=code):
                match = service.join_room(self.store, account.profile(), code, now)
                await self._publish(match)
            case SwitchTeam(team_id=team_id):
                match = service.switch_team(self.store, user_id, team_id)
                await self._publish(match)
            case SetReady(ready=ready):
                match = service.set_ready(self.store, user_id, ready, now)
                self._arm(self._room(match))
                await self._publish(match)
            case LeaveRoom():
                # Idempotent: a finished match already released its seats; the client still needs the clear.
                self._drop_queue_task(user_id)
                if user_id in self.store.presence:
                    left = service.leave(self.store, user_id, now)
                    if left is not None:
                        # Advance first: the leaver's last frame is the empty view, not the closing one.
                        await self._advance(self._room(left), left)
                await conn.send_json({'type': 'battle', 'battle': None})
                await conn.send_json({'type': 'queue', 'queue': None})
            case UseHint(round_id=round_id):
                match = service.use_hint(self.store, user_id, round_id, now)
                await conn.send_json(self._battle_message(match, user_id))
            case SubmitAnswer(round_id=round_id, choice_id=choice_id):
                match = self._match_for(user_id)
                service.answer(self.store, user_id, round_id, choice_id, now)
                self._arm(self._room(match))
                await self._publish(match)
            case Resume(room_code=room_code, seed=seed):
                await self._resume(conn, user_id, room_code, seed)
            case RetrySettlement():
                match = service.retry_settlement(self.store, user_id, now)
                self._start_settlement(self._room(match), match)
            case Hello():
                pass  # hello is handled before dispatch; a repeated hello changes nothing here

    async def _resume(self, conn: Connection, user_id: str, room_code: str, seed: int) -> None:
        room = self.store.rooms.get(room_code)
        if room is not None and room.match.seed == seed and room.match.seat_of(user_id) is not None:
            await conn.send_json(self._battle_message(room.match, user_id))
            return
        try:
            settled = await load_settled_battle(self.sessionmaker, room_code, seed, UUID(user_id))
        except Exception:
            # Storage is unreadable: the client must not keep a stale view. Closing makes the client
            # reconnect and resume.
            logger.exception('Battle resume lookup failed for room %s', room_code)
            await conn.error('internal', 'Внутрішня помилка сервера. Спробуйте ще раз.')
            await conn.close(WS_TRY_AGAIN)
            return
        if settled is not None:
            view = stored_battle_view(settled, room_code, seed, settled.format, user_id, now_ms())
            await conn.send_json({'type': 'battle', 'battle': view.model_dump(by_alias=True)})
            return
        lost = lost_battle_view(room_code, seed, now_ms())
        await conn.send_json({'type': 'battle', 'battle': lost.model_dump(by_alias=True)})

    # --- Publishing ------------------------------------------------------------------

    def _battle_message(self, match: Match, viewer_id: str) -> dict[str, Any]:
        view = battle_view(match, viewer_id, now_ms())
        return {'type': 'battle', 'battle': view.model_dump(by_alias=True)}

    def _queue_message(
        self, format: str, mode: str, topic: str, difficulty: str, expires_at: int, now: int
    ) -> dict[str, Any]:
        view = queue_view(format, mode, topic, difficulty, expires_at, now)
        return {'type': 'queue', 'queue': view.model_dump(by_alias=True)}

    async def _publish(self, match: Match, skip: str | None = None) -> None:
        """Sends each connected seat its own view of the match, except the `skip` account."""
        for seat in match.seats:
            if seat.user_id == skip:
                continue
            conn = self.connections.get(seat.user_id)
            if conn is not None:
                await conn.send_json(self._battle_message(match, seat.user_id))

    async def _send_state(self, conn: Connection, user_id: str) -> None:
        presence = self.store.presence.get(user_id)
        if presence is None:
            await conn.send_json({'type': 'battle', 'battle': None})
            await conn.send_json({'type': 'queue', 'queue': None})
            return
        if presence.kind == 'queue':
            entry = service.queue_entry(self.store, user_id)
            if entry is not None:
                msg = self._queue_message(
                    entry.format, entry.mode, entry.topic, entry.difficulty, entry.expires_ms, now_ms()
                )
                await conn.send_json(msg)
            return
        room = self.store.rooms.get(presence.key)
        if room is not None:
            await conn.send_json(self._battle_message(room.match, user_id))

    # --- Timers ----------------------------------------------------------------------

    def _room(self, match: Match) -> Room:
        room = self.store.rooms.get(match.room_code)
        assert room is not None
        return room

    def _match_for(self, user_id: str) -> Match:
        presence = self.store.presence.get(user_id)
        room = (
            self.store.rooms.get(presence.key) if presence is not None and presence.kind == 'room' else None
        )
        if room is None:
            raise service.BattleError('not_in_room', 'Ви не перебуваєте в кімнаті.')
        return room.match

    def _arm(self, room: Room) -> None:
        """(Re)arms the phase timer for the room's current phase. Idempotent for an unchanged phase."""
        match = room.match
        pending = room.tasks.get('phase')
        if room.armed_seq == match.phase_seq and pending is not None and not pending.done():
            return
        if pending is not None and pending is not asyncio.current_task():
            pending.cancel()
        room.tasks.pop('phase', None)
        room.armed_seq = match.phase_seq
        deadline = service.next_phase_deadline(match)
        if deadline is None or match.status is Status.SETTLING:
            return
        room.tasks['phase'] = asyncio.create_task(
            self._phase_timer(match.room_code, match.phase_seq, deadline)
        )

    async def _phase_timer(self, room_code: str, seq: int, at_ms: int) -> None:
        await _sleep_until(at_ms)
        room = self.store.rooms.get(room_code)
        if room is None:
            return
        match = service.on_phase_timer(self.store, room_code, seq, now_ms())
        if match is None:
            return  # a later phase took over; its own timer is already armed
        await self._advance(room, match)

    async def _advance(self, room: Room, match: Match) -> None:
        """Acts on a match that just changed phase: settle, close, or publish and re-arm."""
        if match.status is Status.SETTLING:
            self._start_settlement(room, match)
        elif match.status in (Status.FINISHED, Status.CANCELLED):
            await self._finish(room, match)
        else:
            await self._publish(match)
            self._arm(room)

    def _arm_grace(self, room: Room, user_id: str) -> None:
        key = f'grace:{user_id}'
        previous = room.tasks.pop(key, None)
        if previous is not None and previous is not asyncio.current_task():
            previous.cancel()
        room.tasks[key] = asyncio.create_task(self._grace_timer(room.match.room_code, user_id))

    def _cancel_grace(self, room_code: str, user_id: str) -> None:
        room = self.store.rooms.get(room_code)
        if room is None:
            return
        task = room.tasks.pop(f'grace:{user_id}', None)
        if task is not None and task is not asyncio.current_task():
            task.cancel()

    async def _grace_timer(self, room_code: str, user_id: str) -> None:
        await asyncio.sleep(c.RECONNECT_GRACE_MS / 1000)
        room = self.store.rooms.get(room_code)
        if room is None:
            return
        room.tasks.pop(f'grace:{user_id}', None)
        match = service.on_grace_expired(self.store, room_code, user_id)
        # A settling match is owned by its settlement write; a late grace expiry must not start a second one.
        if match is not None and match.status is not Status.SETTLING:
            await self._advance(room, match)

    def _arm_queue_expiry(self, user_id: str, expires_at: int) -> None:
        self._drop_queue_task(user_id)
        self.queue_tasks[user_id] = asyncio.create_task(self._queue_expiry(user_id, expires_at))

    def _drop_queue_task(self, user_id: str) -> None:
        task = self.queue_tasks.pop(user_id, None)
        if task is not None and task is not asyncio.current_task():
            task.cancel()

    async def _queue_expiry(self, user_id: str, expires_at: int) -> None:
        await _sleep_until(expires_at)
        self.queue_tasks.pop(user_id, None)
        if service.queue_leave(self.store, user_id):
            conn = self.connections.get(user_id)
            if conn is not None:
                await conn.send_json({'type': 'queue', 'queue': None, 'reason': 'expired'})

    # --- Terminal transitions and settlement ----------------------------------------

    def _start_settlement(self, room: Room, match: Match) -> None:
        """Own the write separately from phase timers and connection handlers."""
        room.tasks['settlement'] = asyncio.create_task(self._settle(room, match))

    async def _settle(self, room: Room, match: Match) -> None:
        """One database write per finished match. A failure leaves the room failed and retryable, unrated."""
        await self._publish(match)
        try:
            settled = await asyncio.wait_for(
                record_ranked_match(self.sessionmaker, _ranked(match)),
                timeout=c.SETTLE_TIMEOUT_MS / 1000,
            )
        except Exception:
            logger.exception('Battle settlement failed for room %s', match.room_code)
            service.mark_failed(match, now_ms())
            await self._publish(match)
            self._arm(room)
            return
        service.mark_settled(match, _seat_results(settled), settled.winner_team_id)
        await self._finish(room, match)

    async def _finish(self, room: Room, match: Match) -> None:
        """Final broadcast, then release: the room, its timers and its seats' presence."""
        await self._publish(match)
        current = asyncio.current_task()
        for task in list(room.tasks.values()):
            if task is not current:
                task.cancel()
        room.tasks.clear()
        service.release(self.store, match)


def _ranked(match: Match) -> RankedBattle:
    winner = service.winner_of(match)
    team_names = {team_id: name for team_id, name, _, _ in c.TEAM_PRESETS}
    return RankedBattle(
        room_code=match.room_code,
        seed=match.seed,
        format=match.format,
        host_user_id=UUID(match.host_id) if match.host_id is not None else None,
        winner_team_id=winner,
        winner_team_name=team_names[winner] if winner is not None else DRAW_TEAM_NAME,
        top_team_score=max(match.team_score(team_id) for team_id in c.TEAM_IDS),
        seats=tuple(
            RankedSeat(
                user_id=UUID(seat.user_id), callsign=seat.callsign, team_id=seat.team_id, score=seat.score
            )
            for seat in match.seats
        ),
        topic=match.topic,
        difficulty=match.difficulty,
    )


def _seat_results(settled: SettledBattle) -> list[SeatResult]:
    return [
        SeatResult(
            user_id=str(seat.user_id),
            team_id=seat.team_id,
            score=seat.score,
            rating_delta=seat.rating_delta,
            rating_after=seat.rating_after,
        )
        for seat in settled.seats
    ]


async def _load_account(session: AsyncSession, token: str) -> Account | None:
    row = (
        await session.execute(
            select(User.id, User.callsign, OnlineRating.rating_points)
            .join(UserSession, UserSession.user_id == User.id)
            .outerjoin(OnlineRating, OnlineRating.user_id == User.id)
            .where(
                UserSession.token_hash == hash_token(token),
                UserSession.expires_at > datetime.now(UTC),
            )
        )
    ).first()
    if row is None:
        return None
    points = row.rating_points if row.rating_points is not None else START_RATING
    return Account(user_id=str(row.id), callsign=row.callsign, rating_points=points)
