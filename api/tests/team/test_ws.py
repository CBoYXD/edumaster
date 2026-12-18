"""The battle WebSocket through the real app: origin, hello, session checks, friend rooms and reconnect.

Each test runs one app (one hub, one store) on a TestClient, against the migrated harness database. Accounts
are created through the public register endpoint, so the session cookies are the real ones.
"""

from collections.abc import Callable, Iterator
from typing import Any
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.testclient import TestClient, WebSocketTestSession
from starlette.websockets import WebSocketDisconnect

from src.auth.service import SESSION_COOKIE
from src.config import get_settings
from src.main import create_app
from src.team.hub import Hub

ORIGIN = 'http://testserver'
PASSWORD = uuid4().hex


@pytest.fixture
def client(database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv('DATABASE_URL', database_url)
    get_settings.cache_clear()
    with TestClient(create_app(), base_url=ORIGIN) as test_client:
        yield test_client
    get_settings.cache_clear()


def register(client: TestClient, callsign: str) -> str:
    """Creates an account through the API and returns its session token. The cookie jar is left empty."""
    response = client.post(
        '/api/auth/register',
        json={'username': f'ws{uuid4().hex[:10]}', 'password': PASSWORD, 'callsign': callsign},
    )
    assert response.status_code == 201, response.text
    token = response.cookies[SESSION_COOKIE]
    client.cookies.clear()
    return token


def open_socket(client: TestClient, token: str | None = None, origin: str | None = ORIGIN) -> Any:
    headers: dict[str, str] = {}
    if origin is not None:
        headers['origin'] = origin
    if token is not None:
        headers['cookie'] = f'{SESSION_COOKIE}={token}'
    return client.websocket_connect('/ws/team', headers=headers)


def hello(ws: WebSocketTestSession) -> None:
    ws.send_json({'type': 'hello'})
    assert ws.receive_json()['type'] == 'welcome'


def read_frame(
    ws: WebSocketTestSession, kind: str, predicate: Callable[[dict[str, Any]], bool] = lambda frame: True
) -> dict[str, Any]:
    """Reads frames until one of `kind` satisfies the predicate. Unrelated frames are skipped."""
    for _ in range(50):
        frame = ws.receive_json()
        if frame.get('type') == kind and predicate(frame):
            return frame
    raise AssertionError(f'no {kind} frame matched')


def read_battle(
    ws: WebSocketTestSession, predicate: Callable[[dict[str, Any]], bool] = lambda battle: True
) -> dict[str, Any]:
    frame = read_frame(ws, 'battle', lambda f: f['battle'] is not None and predicate(f['battle']))
    return frame['battle']


def test_socket_from_a_foreign_origin_or_without_origin_is_refused(client: TestClient) -> None:
    with pytest.raises(WebSocketDisconnect):
        with open_socket(client, origin='https://evil.example'):
            pass
    with pytest.raises(WebSocketDisconnect):
        with open_socket(client, origin=None):
            pass


def test_hello_without_a_live_session_is_refused_and_closed(client: TestClient) -> None:
    with open_socket(client) as ws:
        ws.send_json({'type': 'hello'})
        error = ws.receive_json()
        assert error['type'] == 'error' and error['code'] == 'auth_required'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1008


def test_commands_before_hello_are_refused_but_keep_the_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        refused = ws.receive_json()
        assert refused['type'] == 'error' and refused['code'] == 'hello_required'
        hello(ws)  # the same socket still works once it has said hello


def test_oversized_frame_is_refused_and_closes_the_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        ws.send_text('x' * 4096)
        error = ws.receive_json()
        assert error['code'] == 'message_too_large'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1009


def test_binary_frames_are_refused_with_bad_request(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        ws.send_bytes(b'\x00\x01')
        assert ws.receive_json()['code'] == 'bad_request'
        hello(ws)


def test_logging_out_ends_the_session_on_an_open_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        hello(ws)
        response = client.post('/api/auth/logout', cookies={SESSION_COOKIE: token})
        assert response.status_code == 204
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(ws, 'error')['code'] == 'session_ended'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1008


def test_queue_join_and_leave_over_the_socket(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        hello(ws)
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        queued = read_frame(ws, 'queue', lambda frame: frame['queue'] is not None)
        assert queued['queue']['format'] == 'duel'
        assert queued['queue']['expiresInMs'] > 0
        ws.send_json({'type': 'queue_leave'})
        assert read_frame(ws, 'queue', lambda frame: frame['queue'] is None)['queue'] is None


def test_unknown_room_code_is_reported_as_not_found(client: TestClient) -> None:
    token = register(client, 'Альфа')
    with open_socket(client, token) as ws:
        hello(ws)
        ws.send_json({'type': 'join_room', 'roomCode': 'ZZZZZZ'})
        assert read_frame(ws, 'error')['code'] == 'not_found'


def test_friend_room_by_code_plays_a_round_over_real_sockets(client: TestClient) -> None:
    host_token = register(client, 'Господар')
    guest_token = register(client, 'Гість')
    with open_socket(client, host_token) as host, open_socket(client, guest_token) as guest:
        hello(host)
        hello(guest)
        host.send_json({'type': 'create_room', 'format': 'duel'})
        code = read_battle(host)['roomCode']

        guest.send_json({'type': 'join_room', 'roomCode': code.lower()})  # codes are case-insensitive
        assert len(read_battle(guest)['seats']) == 2

        host.send_json({'type': 'set_ready', 'ready': True})
        guest.send_json({'type': 'set_ready', 'ready': True})
        playing = read_battle(host, lambda battle: battle['status'] == 'playing')
        question = playing['round']
        assert question['correctChoiceId'] is None
        assert len(question['choices']) == 4

        host.send_json({'type': 'use_hint', 'roundId': question['id']})
        assisted = read_battle(host, lambda battle: battle['round']['excludedChoiceId'] is not None)
        excluded = assisted['round']['excludedChoiceId']
        assert excluded in {item['id'] for item in question['choices']}
        assert assisted['round']['correctChoiceId'] is None
        choice = next(item['id'] for item in question['choices'] if item['id'] != excluded)
        host.send_json({'type': 'submit_answer', 'roundId': question['id'], 'choiceId': choice})
        answered = read_battle(host, lambda battle: battle['round']['myChoiceId'] is not None)
        assert answered['round']['myChoiceId'] == choice

        host.send_json({'type': 'leave_room'})
        cancelled = read_battle(guest, lambda battle: battle['status'] == 'cancelled')
        assert cancelled['cancelReason'] == 'player_left'


def test_dropped_socket_keeps_the_seat_and_reconnect_resumes_it(client: TestClient) -> None:
    host_token = register(client, 'Господар')
    guest_token = register(client, 'Гість')
    with open_socket(client, guest_token) as guest:
        hello(guest)
        with open_socket(client, host_token) as host:
            hello(host)
            host.send_json({'type': 'create_room', 'format': 'duel'})
            created = read_battle(host)
            code, host_seat = created['roomCode'], created['youSeatIndex']
            guest.send_json({'type': 'join_room', 'roomCode': code})
            read_battle(guest)
        # The host's socket has closed; its seat is held for the reconnect grace.
        dark = read_battle(guest, lambda battle: any(not seat['connected'] for seat in battle['seats']))
        assert dark['status'] == 'waiting'

        with open_socket(client, host_token) as host_again:
            hello(host_again)
            resumed = read_battle(host_again)
            assert resumed['roomCode'] == code
            assert resumed['youSeatIndex'] == host_seat
        back = read_battle(guest, lambda battle: all(seat['connected'] for seat in battle['seats']))
        assert back['roomCode'] == code


def test_storage_failure_fails_one_command_closed_and_keeps_the_socket(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A database outage during a command must not drop the socket or change any battle state."""
    token = register(client, 'Тест')
    with open_socket(client, token) as ws:
        hello(ws)

        async def broken_lookup(self: Hub, token: str | None) -> None:
            raise RuntimeError('database is down')

        monkeypatch.setattr(Hub, 'account', broken_lookup)
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(ws, 'error')['code'] == 'internal'

        monkeypatch.undo()
        ws.send_json({'type': 'queue_join', 'format': 'duel'})
        assert read_frame(ws, 'queue')['queue'] is not None


def test_storage_failure_during_hello_closes_with_a_retryable_code(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """An unverifiable session cannot restore a seat: close 1013 so the client reconnects."""
    token = register(client, 'Тест')
    with open_socket(client, token) as ws:

        async def broken_lookup(self: Hub, token: str | None) -> None:
            raise RuntimeError('database is down')

        monkeypatch.setattr(Hub, 'account', broken_lookup)
        ws.send_json({'type': 'hello'})
        assert read_frame(ws, 'error')['code'] == 'internal'
        with pytest.raises(WebSocketDisconnect) as closed:
            ws.receive_json()
        assert closed.value.code == 1013

    monkeypatch.undo()
    with open_socket(client, token) as retry:
        hello(retry)
        assert read_frame(retry, 'battle')['battle'] is None
