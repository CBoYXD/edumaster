"""Client → server battle messages: strict parsing into typed commands. Pure, no I/O.

Every field is checked for type and size here. Anything malformed becomes a `ProtocolError` with a stable code
and never reaches the rules. Identity is not a field: the server takes it from the signed-in session.
"""

import json
from dataclasses import dataclass

from src.team import constants as c


class ProtocolError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class Hello:
    pass


@dataclass(frozen=True)
class QueueJoin:
    format: str
    mode: str = c.DEFAULT_MODE
    topic: str = c.DEFAULT_TOPIC
    difficulty: str = c.DEFAULT_DIFFICULTY


@dataclass(frozen=True)
class QueueLeave:
    pass


@dataclass(frozen=True)
class CreateRoom:
    format: str
    mode: str = c.DEFAULT_MODE
    topic: str = c.DEFAULT_TOPIC
    difficulty: str = c.DEFAULT_DIFFICULTY


@dataclass(frozen=True)
class JoinRoom:
    code: str


@dataclass(frozen=True)
class SwitchTeam:
    team_id: str


@dataclass(frozen=True)
class SetReady:
    ready: bool


@dataclass(frozen=True)
class LeaveRoom:
    pass


@dataclass(frozen=True)
class UseHint:
    round_id: str


@dataclass(frozen=True)
class SubmitAnswer:
    round_id: str
    choice_id: str


@dataclass(frozen=True)
class Resume:
    room_code: str
    seed: int


@dataclass(frozen=True)
class RetrySettlement:
    pass


type Command = (
    Hello
    | QueueJoin
    | QueueLeave
    | CreateRoom
    | JoinRoom
    | SwitchTeam
    | SetReady
    | LeaveRoom
    | UseHint
    | SubmitAnswer
    | Resume
    | RetrySettlement
)

BAD_REQUEST = ProtocolError('bad_request', 'Некоректне повідомлення.')
ROOM_CODE_MAX_LENGTH = 12
ID_MAX_LENGTH = 64


def _text(data: dict[str, object], key: str, max_length: int) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not 1 <= len(value) <= max_length:
        raise BAD_REQUEST
    return value


def _room_code(data: dict[str, object]) -> str:
    code = _text(data, 'roomCode', ROOM_CODE_MAX_LENGTH).strip().upper()
    if not code.isalnum():
        raise BAD_REQUEST
    return code


def _format(data: dict[str, object]) -> str:
    value = data.get('format')
    if not isinstance(value, str) or value not in c.FORMAT_SEATS:
        raise ProtocolError('bad_format', 'Невідомий формат матчу.')
    return value


def _mode(data: dict[str, object]) -> str:
    value = data.get('mode')
    if value is None:
        return c.DEFAULT_MODE
    if not isinstance(value, str) or value not in c.WORLD_MODES:
        raise ProtocolError('bad_mode', 'Невідомий режим гри.')
    return value


def _topic(data: dict[str, object]) -> str:
    value = data.get('topic')
    if value is None:
        return c.DEFAULT_TOPIC
    if not isinstance(value, str) or value not in c.DUEL_TOPICS:
        raise ProtocolError('bad_topic', 'Невідома тема дуелі.')
    return value


def _difficulty(data: dict[str, object]) -> str:
    value = data.get('difficulty')
    if value is None:
        return c.DEFAULT_DIFFICULTY
    if not isinstance(value, str) or value not in c.DIFFICULTIES:
        raise ProtocolError('bad_difficulty', 'Невідома складність.')
    return value


def _seed(data: dict[str, object]) -> int:
    value = data.get('seed')
    if isinstance(value, bool) or not isinstance(value, int) or not 1 <= value <= c.MAX_SEED:
        raise BAD_REQUEST
    return value


def parse_client_message(raw: str) -> Command:
    if len(raw.encode()) > c.MAX_CLIENT_MESSAGE_BYTES:
        raise ProtocolError('message_too_large', 'Повідомлення завелике.')
    try:
        data = json.loads(raw)
    except ValueError:
        raise BAD_REQUEST from None
    if not isinstance(data, dict):
        raise BAD_REQUEST

    kind = data.get('type')
    if not isinstance(kind, str):
        raise BAD_REQUEST
    match kind:
        case 'hello':
            return Hello()
        case 'queue_join':
            return QueueJoin(
                format=_format(data),
                mode=_mode(data),
                topic=_topic(data),
                difficulty=_difficulty(data),
            )
        case 'queue_leave':
            return QueueLeave()
        case 'create_room':
            return CreateRoom(
                format=_format(data),
                mode=_mode(data),
                topic=_topic(data),
                difficulty=_difficulty(data),
            )
        case 'join_room':
            return JoinRoom(code=_room_code(data))
        case 'switch_team':
            return SwitchTeam(team_id=_text(data, 'team', 16))
        case 'set_ready':
            ready = data.get('ready')
            if not isinstance(ready, bool):
                raise BAD_REQUEST
            return SetReady(ready=ready)
        case 'leave_room':
            return LeaveRoom()
        case 'use_hint':
            return UseHint(round_id=_text(data, 'roundId', ID_MAX_LENGTH))
        case 'submit_answer':
            return SubmitAnswer(
                round_id=_text(data, 'roundId', ID_MAX_LENGTH),
                choice_id=_text(data, 'choiceId', ID_MAX_LENGTH),
            )
        case 'resume':
            return Resume(room_code=_room_code(data), seed=_seed(data))
        case 'retry_settlement':
            return RetrySettlement()
        case _:
            raise ProtocolError('unknown_type', 'Невідомий тип повідомлення.')
