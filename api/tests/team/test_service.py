import pytest

from src.team import repo, service
from src.team.service import Removal


class FakeSocket:
    async def send_json(self, data: object) -> None:
        pass


@pytest.fixture(autouse=True)
def clean_rooms():
    repo.rooms.clear()
    yield
    repo.rooms.clear()


def make_room(team_count: int = 2):
    return service.create_room(
        host_id='host',
        host_uid=None,
        host_callsign='Host',
        socket=FakeSocket(),
        world='sapper',
        topic_ids=[],
        team_count=team_count,
        question_count=10,
    )


def add_player(room, player_id: str):
    team_id = service.pick_balanced_team_id(room.state)
    room.state.players.append(service.create_player_state(player_id, None, player_id, team_id))
    room.sockets[player_id] = FakeSocket()


def test_create_room_registers_waiting_room_with_host():
    room = make_room(team_count=3)
    assert repo.rooms[room.state.room_code] is room
    assert room.state.status == 'waiting'
    assert [t.id for t in room.state.teams] == ['alpha', 'omega', 'sigma']
    assert room.state.players[0].team_id == 'alpha'
    assert len(room.state.room_code) == 6


def test_players_are_balanced_across_teams():
    room = make_room()
    add_player(room, 'p2')
    add_player(room, 'p3')
    add_player(room, 'p4')
    counts = {t.id: sum(p.team_id == t.id for p in room.state.players) for t in room.state.teams}
    assert counts == {'alpha': 2, 'omega': 2}


def test_start_match_is_ranked_only_with_two_players_on_two_teams():
    room = make_room()
    service.start_match(room.state)
    assert room.state.ranked_eligible is False

    room = make_room()
    add_player(room, 'p2')
    service.start_match(room.state)
    assert room.state.status == 'playing'
    assert room.state.ranked_eligible is True


def test_feed_is_newest_first_and_capped():
    room = make_room()
    for i in range(20):
        service.push_feed(room.state, 'alpha', 'Host', f'event {i}', i)
    assert len(room.state.feed) == 14
    assert room.state.feed[0].text == 'event 19'


def test_finish_match_picks_highest_scoring_team():
    room = make_room()
    add_player(room, 'p2')
    service.start_match(room.state)
    room.state.players[0].score = 100
    room.state.players[1].score = 40
    assert service.finish_match(room.state) is True
    assert room.state.status == 'finished'
    assert room.state.winner_team_id == room.state.players[0].team_id
    assert service.finish_match(room.state) is False


def test_finish_match_reports_draw_on_equal_score_and_progress():
    room = make_room()
    add_player(room, 'p2')
    service.start_match(room.state)
    room.state.players[0].score = room.state.players[1].score = 50
    service.finish_match(room.state)
    assert room.state.winner_team_id is None


def test_leaving_waiting_room_passes_host_and_deletes_empty_room():
    room = make_room()
    add_player(room, 'p2')
    code = room.state.room_code

    result, outcome = service.remove_player(code, 'host')
    assert outcome is Removal.BROADCAST
    assert result is not None and result.state.host_id == 'p2'

    result, outcome = service.remove_player(code, 'p2')
    assert result is None and outcome is Removal.NOTHING
    assert code not in repo.rooms


def test_disconnect_during_match_finishes_when_everyone_left_is_done():
    room = make_room()
    add_player(room, 'p2')
    service.start_match(room.state)
    room.state.players[1].finished = True

    _, outcome = service.remove_player(room.state.room_code, 'host')
    assert outcome is Removal.FINISH
