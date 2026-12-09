import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.team import repo
from src.team import ws as team_ws
from src.team.router import router as team_router
from src.team.ws import CreateTeamRoom, Hello, TeamAnswer, TeamModeAction, clamp_int, parse_client_message


def test_clamp_int_rounds_clamps_and_falls_back():
    assert clamp_int(7.5, 0, 10, 3) == 8
    assert clamp_int(99, 0, 10, 3) == 10
    assert clamp_int('abc', 0, 10, 3) == 3
    assert clamp_int(0, 2, 10, 5) == 5
    assert clamp_int(float('nan'), 0, 10, 4) == 4


def test_parse_rejects_garbage():
    assert parse_client_message('not json') is None
    assert parse_client_message('[]') is None
    assert parse_client_message('null') is None
    assert parse_client_message('{"type": "nope"}') is None


def test_parse_hello_validates_fields():
    msg = parse_client_message('{"type":"hello","playerId":"ab","uid":"u1","callsign":"x"}')
    assert msg == Hello(player_id=None, uid='u1', callsign='')


def test_parse_create_room_clamps_values():
    msg = parse_client_message(
        '{"type":"create_team_room","world":"bogus","teamCount":9,"questionCount":1,"topicIds":["a",1]}'
    )
    assert msg == CreateTeamRoom(world='sapper', team_count=4, question_count=6, topic_ids=['a'])


def test_parse_answer_and_action_limits():
    assert parse_client_message('{"type":"team_answer","correct":true,"points":99999}') == TeamAnswer(
        True, 2000
    )
    action = parse_client_message('{"type":"team_mode_action","bonusPoints":5,"progressDelta":1}')
    assert action == TeamModeAction(5, 1, 'виконав дію режиму')


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch):
    repo.rooms.clear()
    recorded: list[str] = []

    async def fake_record(_sessionmaker: object, state: object) -> None:
        recorded.append(state.room_code)  # type: ignore[attr-defined]

    monkeypatch.setattr(team_ws, 'record_ranked_match', fake_record)

    app = FastAPI()
    app.state.sessionmaker = None  # guests never touch the database
    app.include_router(team_router, prefix='/api')
    app.include_router(team_ws.router)
    test_client = TestClient(app)
    test_client.recorded = recorded  # type: ignore[attr-defined]
    yield test_client
    repo.rooms.clear()


def hello(ws, player_id: str, callsign: str) -> None:
    ws.send_json({'type': 'hello', 'playerId': player_id, 'callsign': callsign})
    assert ws.receive_json()['type'] == 'welcome'


def test_full_ranked_match_flow(client: TestClient):
    with client.websocket_connect('/ws/team') as host, client.websocket_connect('/ws/team') as guest:
        hello(host, 'host-1', 'Host')
        host.send_json({'type': 'create_team_room', 'world': 'tower', 'teamCount': 2, 'questionCount': 8})
        room = host.receive_json()['room']
        code = room['roomCode']
        assert room['status'] == 'waiting' and room['world'] == 'tower'

        assert client.get('/api/rooms').json()['rooms'][0]['roomCode'] == code

        hello(guest, 'guest-1', 'Guest')
        guest.send_json({'type': 'join_team_room', 'roomCode': code.lower()})
        assert len(guest.receive_json()['room']['players']) == 2
        assert len(host.receive_json()['room']['players']) == 2

        host.send_json({'type': 'start_team_match'})
        assert host.receive_json()['room']['status'] == 'playing'
        guest.receive_json()

        host.send_json({'type': 'team_answer', 'correct': True, 'points': 120})
        state = host.receive_json()['room']
        assert state['teams'][0]['score'] == 120
        guest.receive_json()

        host.send_json({'type': 'end_team_match'})
        final = host.receive_json()['room']
        assert final['status'] == 'finished'
        assert final['winnerTeamId'] == 'alpha'
        assert final['rankedEligible'] is True
        assert client.recorded == [code]  # type: ignore[attr-defined]


def test_join_unknown_room_returns_error(client: TestClient):
    with client.websocket_connect('/ws/team') as ws:
        hello(ws, 'player-1', 'Solo')
        ws.send_json({'type': 'join_team_room', 'roomCode': 'ZZZZZZ'})
        message = ws.receive_json()
        assert message['type'] == 'error'
        assert 'ZZZZZZ' in message['message']


def test_only_host_can_start(client: TestClient):
    with client.websocket_connect('/ws/team') as host, client.websocket_connect('/ws/team') as guest:
        hello(host, 'host-1', 'Host')
        host.send_json({'type': 'create_team_room'})
        code = host.receive_json()['room']['roomCode']
        hello(guest, 'guest-1', 'Guest')
        guest.send_json({'type': 'join_team_room', 'roomCode': code})
        guest.receive_json()
        host.receive_json()

        guest.send_json({'type': 'start_team_match'})
        assert guest.receive_json()['type'] == 'error'


def test_messages_before_hello_are_ignored(client: TestClient):
    with client.websocket_connect('/ws/team') as ws:
        ws.send_json({'type': 'create_team_room'})
        ws.send_json({'type': 'hello', 'playerId': 'player-1', 'callsign': 'Late'})
        assert ws.receive_json()['type'] == 'welcome'
        assert repo.rooms == {}
