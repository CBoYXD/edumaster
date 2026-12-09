"""Team-game WebSocket endpoint: message parsing, one handler per message type, dispatch."""

import json
import logging
import math
import secrets
from dataclasses import dataclass
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from src.auth.service import SESSION_COOKIE, get_user_by_token
from src.config import get_settings
from src.ratings.service import record_ranked_match
from src.team import repo, service
from src.team.constants import (
    CALLSIGN_MAX_LENGTH,
    CALLSIGN_MIN_LENGTH,
    DEFAULT_ACTION_LABEL,
    DEFAULT_CALLSIGN,
    DEFAULT_QUESTION_COUNT,
    DEFAULT_WORLD,
    MAX_ACTION_LABEL_LENGTH,
    MAX_ANSWER_POINTS,
    MAX_BONUS_POINTS,
    MAX_PLAYERS_PER_ROOM,
    MAX_PROGRESS_DELTA,
    MAX_QUESTION_COUNT,
    MAX_TEAM_COUNT,
    MAX_TOPIC_IDS,
    MIN_QUESTION_COUNT,
    MIN_TEAM_COUNT,
    PLAYER_ID_MAX_LENGTH,
    PLAYER_ID_MIN_LENGTH,
    UID_MAX_LENGTH,
    WORLD_MODES,
)
from src.team.repo import Room
from src.team.service import Removal

logger = logging.getLogger(__name__)

router = APIRouter()

WS_POLICY_VIOLATION = 1008

# ---------------------------------------------------------------------------
# Client -> server messages (already validated and clamped by parse_client_message)
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Hello:
    player_id: str | None
    uid: str | None
    callsign: str


@dataclass(frozen=True)
class CreateTeamRoom:
    world: str
    team_count: int
    question_count: int
    topic_ids: list[str]


@dataclass(frozen=True)
class JoinTeamRoom:
    room_code: str


@dataclass(frozen=True)
class SwitchTeam:
    team_id: str


@dataclass(frozen=True)
class StartTeamMatch: ...


@dataclass(frozen=True)
class TeamAnswer:
    correct: bool
    points: int


@dataclass(frozen=True)
class TeamModeAction:
    bonus_points: int
    progress_delta: int
    summary_text: str


@dataclass(frozen=True)
class PlayerFinished: ...


@dataclass(frozen=True)
class EndTeamMatch: ...


@dataclass(frozen=True)
class LeaveTeamRoom: ...


type ClientMessage = (
    Hello
    | CreateTeamRoom
    | JoinTeamRoom
    | SwitchTeam
    | StartTeamMatch
    | TeamAnswer
    | TeamModeAction
    | PlayerFinished
    | EndTeamMatch
    | LeaveTeamRoom
)


def _to_number(value: object) -> float:
    """Loose numeric coercion (bools, numeric strings); anything else counts as 0."""
    if isinstance(value, bool):
        return float(value)
    if isinstance(value, int | float):
        return float(value) if math.isfinite(value) else 0.0
    if isinstance(value, str):
        try:
            number = float(value.strip())
        except ValueError:
            return 0.0
        return number if math.isfinite(number) else 0.0
    return 0.0


def clamp_int(value: object, low: int, high: int, fallback: int) -> int:
    """Rounds to an integer and clamps into [low, high]; non-numeric or zero input yields `fallback`."""
    number = _to_number(value) or fallback
    return max(low, min(high, math.floor(number + 0.5)))


def _str(data: dict[str, Any], key: str) -> str:
    value = data.get(key)
    return value if isinstance(value, str) else ''


def parse_client_message(raw: str) -> ClientMessage | None:
    try:
        data = json.loads(raw)
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None

    match _str(data, 'type'):
        case 'hello':
            name = _str(data, 'callsign').strip()
            player_id = _str(data, 'playerId')
            uid = _str(data, 'uid')
            return Hello(
                player_id=player_id[:PLAYER_ID_MAX_LENGTH]
                if len(player_id) >= PLAYER_ID_MIN_LENGTH
                else None,
                uid=uid[:UID_MAX_LENGTH] or None,
                callsign=name[:CALLSIGN_MAX_LENGTH] if len(name) >= CALLSIGN_MIN_LENGTH else '',
            )
        case 'create_team_room':
            world = _str(data, 'world') or DEFAULT_WORLD
            raw_topics = data.get('topicIds')
            topic_ids = [t for t in raw_topics if isinstance(t, str)] if isinstance(raw_topics, list) else []
            return CreateTeamRoom(
                world=world if world in WORLD_MODES else DEFAULT_WORLD,
                team_count=clamp_int(data.get('teamCount'), MIN_TEAM_COUNT, MAX_TEAM_COUNT, MIN_TEAM_COUNT),
                question_count=clamp_int(
                    data.get('questionCount'), MIN_QUESTION_COUNT, MAX_QUESTION_COUNT, DEFAULT_QUESTION_COUNT
                ),
                # An empty list means "full course"; the client resolves it.
                topic_ids=topic_ids[:MAX_TOPIC_IDS],
            )
        case 'join_team_room':
            return JoinTeamRoom(room_code=_str(data, 'roomCode').strip().upper())
        case 'switch_team':
            return SwitchTeam(team_id=_str(data, 'teamId'))
        case 'start_team_match':
            return StartTeamMatch()
        case 'team_answer':
            return TeamAnswer(
                correct=bool(data.get('correct')),
                points=clamp_int(data.get('points'), 0, MAX_ANSWER_POINTS, 0),
            )
        case 'team_mode_action':
            summary = _str(data, 'summaryText').strip()
            return TeamModeAction(
                bonus_points=clamp_int(data.get('bonusPoints'), 0, MAX_BONUS_POINTS, 0),
                progress_delta=clamp_int(data.get('progressDelta'), 0, MAX_PROGRESS_DELTA, 0),
                summary_text=summary[:MAX_ACTION_LABEL_LENGTH] if summary else DEFAULT_ACTION_LABEL,
            )
        case 'player_finished':
            return PlayerFinished()
        case 'end_team_match':
            return EndTeamMatch()
        case 'leave_team_room':
            return LeaveTeamRoom()
        case _:
            return None


# ---------------------------------------------------------------------------
# Connection + helpers
# ---------------------------------------------------------------------------


class Connection:
    """State of one WebSocket connection; `player_id` is set once `hello` has been handled."""

    def __init__(self, ws: WebSocket) -> None:
        self.ws = ws
        self.player_id: str | None = None
        self.uid: str | None = None
        self.callsign = DEFAULT_CALLSIGN
        self.room_code: str | None = None

    async def send_json(self, data: object) -> None:
        try:
            await self.ws.send_json(data)
        except RuntimeError, WebSocketDisconnect:
            pass  # The peer is gone; its close handler cleans up.

    async def send_error(self, message: str) -> None:
        await self.send_json({'type': 'error', 'message': message})


def room_state_message(room: Room) -> dict[str, Any]:
    return {'type': 'room_state', 'room': room.state.model_dump(by_alias=True)}


async def broadcast_state(room: Room) -> None:
    message = room_state_message(room)
    for socket in list(room.sockets.values()):
        await socket.send_json(message)


async def finish_and_broadcast(conn: Connection, room: Room) -> None:
    """Ends the match, stores ranked results server-side, then tells everyone."""
    if not service.finish_match(room.state):
        return
    if room.state.ranked_eligible:
        sessionmaker = conn.ws.app.state.sessionmaker
        try:
            await record_ranked_match(sessionmaker, room.state)
        except Exception:
            logger.exception('Failed to record ranked match %s', room.state.room_code)
    await broadcast_state(room)


async def detach_from_room(conn: Connection) -> None:
    if conn.room_code is None or conn.player_id is None:
        return
    room_code, conn.room_code = conn.room_code, None
    room, outcome = service.remove_player(room_code, conn.player_id)
    if room is None:
        return
    if outcome is Removal.FINISH:
        await finish_and_broadcast(conn, room)
    elif outcome is Removal.BROADCAST:
        await broadcast_state(room)


def current_room(conn: Connection, status: str) -> Room | None:
    """The connection's room if it exists and is in the expected status."""
    if conn.room_code is None:
        return None
    room = repo.rooms.get(conn.room_code)
    return room if room is not None and room.state.status == status else None


# ---------------------------------------------------------------------------
# Handlers, one per message type
# ---------------------------------------------------------------------------


async def handle_hello(conn: Connection, msg: Hello, session_token: str | None) -> None:
    user = None
    if session_token:
        try:
            async with conn.ws.app.state.sessionmaker() as session:
                user = await get_user_by_token(session, session_token)
        except Exception:
            logger.exception('Session lookup failed; continuing as guest')

    if user is not None:
        # Signed-in players are identified by the server, not by what the client claims.
        conn.player_id = str(user.id)
        conn.uid = str(user.id)
        conn.callsign = user.callsign
    else:
        conn.player_id = msg.player_id or f'usr-{secrets.token_hex(4)}'
        conn.uid = None
        conn.callsign = msg.callsign or f'{DEFAULT_CALLSIGN}_{conn.player_id[-4:]}'
    await conn.send_json({'type': 'welcome', 'playerId': conn.player_id, 'callsign': conn.callsign})


async def handle_create_team_room(conn: Connection, player_id: str, msg: CreateTeamRoom) -> None:
    await detach_from_room(conn)
    room = service.create_room(
        host_id=player_id,
        host_uid=conn.uid,
        host_callsign=conn.callsign,
        socket=conn,
        world=msg.world,
        topic_ids=msg.topic_ids,
        team_count=msg.team_count,
        question_count=msg.question_count,
    )
    conn.room_code = room.state.room_code
    await conn.send_json(room_state_message(room))


async def handle_join_team_room(conn: Connection, player_id: str, msg: JoinTeamRoom) -> None:
    room = repo.rooms.get(msg.room_code)
    if room is None:
        await conn.send_error(f'Кімнату #{msg.room_code} не знайдено.')
        return
    if room.state.status != 'waiting':
        await conn.send_error('Матч у цій кімнаті вже розпочато або завершено.')
        return
    if len(room.state.players) >= MAX_PLAYERS_PER_ROOM:
        await conn.send_error(f'Кімната вже переповнена (макс. {MAX_PLAYERS_PER_ROOM} гравців).')
        return

    await detach_from_room(conn)
    conn.room_code = msg.room_code
    room.sockets[player_id] = conn

    if (existing := service.find_player(room.state, player_id)) is not None:
        existing.connected = True
        existing.callsign = conn.callsign
        existing.uid = conn.uid
    else:
        team_id = service.pick_balanced_team_id(room.state)
        room.state.players.append(service.create_player_state(player_id, conn.uid, conn.callsign, team_id))

    await broadcast_state(room)


async def handle_switch_team(conn: Connection, player_id: str, msg: SwitchTeam) -> None:
    room = current_room(conn, 'waiting')
    if room is None or not any(t.id == msg.team_id for t in room.state.teams):
        return
    if (me := service.find_player(room.state, player_id)) is None:
        return
    me.team_id = msg.team_id
    await broadcast_state(room)


async def handle_start_team_match(conn: Connection, player_id: str) -> None:
    room = current_room(conn, 'waiting')
    if room is None:
        return
    if room.state.host_id != player_id:
        await conn.send_error('Лише організатор кімнати може розпочати гру.')
        return
    service.start_match(room.state)
    await broadcast_state(room)


async def handle_team_answer(conn: Connection, player_id: str, msg: TeamAnswer) -> None:
    room = current_room(conn, 'playing')
    if room is None:
        return
    me = service.find_player(room.state, player_id)
    if me is None or me.finished:
        return

    me.solved += 1
    if msg.correct:
        me.correct += 1
        me.streak += 1
        me.score += msg.points
        service.push_feed(
            room.state, me.team_id, me.callsign, f'розв’язав формулу (+{msg.points})', msg.points
        )
    else:
        me.streak = 0

    service.recompute_team_scores(room.state)
    await broadcast_state(room)


async def handle_team_mode_action(conn: Connection, player_id: str, msg: TeamModeAction) -> None:
    room = current_room(conn, 'playing')
    if room is None:
        return
    me = service.find_player(room.state, player_id)
    if me is None or me.finished:
        return

    me.score += msg.bonus_points
    if msg.progress_delta > 0:
        me.mode_actions_completed += 1
    if (team := next((t for t in room.state.teams if t.id == me.team_id), None)) is not None:
        team.mode_progress += msg.progress_delta

    service.recompute_team_scores(room.state)
    service.push_feed(room.state, me.team_id, me.callsign, msg.summary_text, msg.bonus_points)
    await broadcast_state(room)


async def handle_player_finished(conn: Connection, player_id: str) -> None:
    room = current_room(conn, 'playing')
    if room is None:
        return
    if (me := service.find_player(room.state, player_id)) is not None:
        me.finished = True
    if all(p.finished for p in room.state.players if p.connected):
        await finish_and_broadcast(conn, room)
    else:
        await broadcast_state(room)


async def handle_end_team_match(conn: Connection, player_id: str) -> None:
    room = current_room(conn, 'playing')
    if room is not None and room.state.host_id == player_id:
        await finish_and_broadcast(conn, room)


async def dispatch(conn: Connection, msg: ClientMessage, session_token: str | None) -> None:
    if isinstance(msg, Hello):
        await handle_hello(conn, msg, session_token)
        return
    # Every other message requires a completed hello.
    if conn.player_id is None:
        return
    player_id = conn.player_id

    match msg:
        case CreateTeamRoom():
            await handle_create_team_room(conn, player_id, msg)
        case JoinTeamRoom():
            await handle_join_team_room(conn, player_id, msg)
        case SwitchTeam():
            await handle_switch_team(conn, player_id, msg)
        case StartTeamMatch():
            await handle_start_team_match(conn, player_id)
        case TeamAnswer():
            await handle_team_answer(conn, player_id, msg)
        case TeamModeAction():
            await handle_team_mode_action(conn, player_id, msg)
        case PlayerFinished():
            await handle_player_finished(conn, player_id)
        case EndTeamMatch():
            await handle_end_team_match(conn, player_id)
        case LeaveTeamRoom():
            await detach_from_room(conn)


@router.websocket('/ws/team')
async def team_socket(ws: WebSocket) -> None:
    origins = get_settings().origins
    origin = (ws.headers.get('origin') or '').rstrip('/')
    if origins and origin not in origins:
        await ws.close(code=WS_POLICY_VIOLATION)
        return

    await ws.accept()
    conn = Connection(ws)
    session_token = ws.cookies.get(SESSION_COOKIE)
    try:
        while True:
            msg = parse_client_message(await ws.receive_text())
            if msg is not None:
                await dispatch(conn, msg, session_token)
    except WebSocketDisconnect:
        pass
    finally:
        await detach_from_room(conn)
