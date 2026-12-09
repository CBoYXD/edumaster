"""Room rules. Pure state transitions: no I/O, so everything here is unit-testable."""

import secrets
from enum import StrEnum
from time import time

from src.team import repo
from src.team.constants import (
    FEED_MAX_LENGTH,
    MAX_SEED,
    ROOM_CODE_ALPHABET,
    ROOM_CODE_LENGTH,
    TEAM_PRESETS,
)
from src.team.repo import Room, Sender
from src.team.schemas import (
    TeamDefinition,
    TeamFeedEvent,
    TeamPlayerState,
    TeamRoomState,
)


def now_ms() -> int:
    return int(time() * 1000)


def random_seed() -> int:
    return secrets.randbelow(MAX_SEED) + 1


def generate_room_code() -> str:
    while True:
        code = ''.join(secrets.choice(ROOM_CODE_ALPHABET) for _ in range(ROOM_CODE_LENGTH))
        if code not in repo.rooms:
            return code


def create_player_state(player_id: str, uid: str | None, callsign: str, team_id: str) -> TeamPlayerState:
    return TeamPlayerState(id=player_id, uid=uid, callsign=callsign, team_id=team_id)


def create_room(
    *,
    host_id: str,
    host_uid: str | None,
    host_callsign: str,
    socket: Sender,
    world: str,
    topic_ids: list[str],
    team_count: int,
    question_count: int,
) -> Room:
    """Builds a waiting room with the host as its first player and registers it in the store."""
    teams = [
        TeamDefinition(id=team_id, name=name, color_hex=color, bg_class=bg)
        for team_id, name, color, bg in TEAM_PRESETS[:team_count]
    ]
    state = TeamRoomState(
        room_code=generate_room_code(),
        host_id=host_id,
        host_uid=host_uid,
        world=world,
        topic_ids=topic_ids,
        question_count=question_count,
        seed=random_seed(),
        teams=teams,
        players=[create_player_state(host_id, host_uid, host_callsign, teams[0].id)],
    )
    room = Room(state=state, sockets={host_id: socket})
    repo.rooms[state.room_code] = room
    return room


def pick_balanced_team_id(state: TeamRoomState) -> str:
    """Team with the fewest players; ties go to the earliest team."""
    counts = {team.id: 0 for team in state.teams}
    for player in state.players:
        counts[player.team_id] = counts.get(player.team_id, 0) + 1
    return min(state.teams, key=lambda team: counts[team.id]).id


def find_player(state: TeamRoomState, player_id: str) -> TeamPlayerState | None:
    return next((p for p in state.players if p.id == player_id), None)


def recompute_team_scores(state: TeamRoomState) -> None:
    for team in state.teams:
        team.score = sum(p.score for p in state.players if p.team_id == team.id)


def push_feed(state: TeamRoomState, team_id: str, callsign: str, text: str, points: int) -> None:
    """Prepends an event to the feed, newest first, capped at FEED_MAX_LENGTH."""
    event = TeamFeedEvent(
        id=secrets.token_hex(4),
        timestamp=now_ms(),
        team_id=team_id,
        callsign=callsign,
        text=text,
        points=points,
    )
    state.feed = [event, *state.feed][:FEED_MAX_LENGTH]


def start_match(state: TeamRoomState) -> None:
    """Resets scores and progress, then moves a waiting room into the playing state."""
    state.status = 'playing'
    state.started_at = now_ms()
    state.seed = random_seed()
    active_teams = {p.team_id for p in state.players}
    state.ranked_eligible = len(state.players) >= 2 and len(active_teams) >= 2
    state.feed = []
    for team in state.teams:
        team.score = 0
        team.mode_progress = 0
    for player in state.players:
        player.score = 0
        player.solved = 0
        player.correct = 0
        player.streak = 0
        player.mode_actions_completed = 0
        player.finished = False


def finish_match(state: TeamRoomState) -> bool:
    """Marks the match finished and picks the winner. Returns False if it already was."""
    if state.status == 'finished':
        return False
    recompute_team_scores(state)
    state.status = 'finished'
    state.finished_at = now_ms()

    active = [t for t in state.teams if any(p.team_id == t.id for p in state.players)]
    ranking = sorted(active or state.teams, key=lambda t: (-t.score, -t.mode_progress))
    is_draw = (
        len(ranking) >= 2
        and ranking[0].score == ranking[1].score
        and ranking[0].mode_progress == ranking[1].mode_progress
    )
    state.winner_team_id = None if is_draw else ranking[0].id
    return True


class Removal(StrEnum):
    """What the caller must do after a player has been removed."""

    NOTHING = 'nothing'
    BROADCAST = 'broadcast'
    FINISH = 'finish'


def remove_player(room_code: str, player_id: str) -> tuple[Room | None, Removal]:
    """
    Applies the per-status leave rules: waiting -> the player leaves (host passes on),
    playing -> marked disconnected and finished, finished -> dropped once nobody is left.
    Empty rooms are deleted from the store.
    """
    room = repo.rooms.get(room_code)
    if room is None:
        return None, Removal.NOTHING

    state = room.state
    room.sockets.pop(player_id, None)

    if state.status == 'waiting':
        state.players = [p for p in state.players if p.id != player_id]
        if not state.players:
            del repo.rooms[room_code]
            return None, Removal.NOTHING
        if state.host_id == player_id:
            state.host_id = state.players[0].id
            state.host_uid = state.players[0].uid
        return room, Removal.BROADCAST

    if state.status == 'playing':
        if (player := find_player(state, player_id)) is not None:
            player.connected = False
            player.finished = True
        connected = [p for p in state.players if p.connected]
        if not connected:
            del repo.rooms[room_code]
            return None, Removal.NOTHING
        if all(p.finished for p in connected):
            return room, Removal.FINISH
        return room, Removal.BROADCAST

    if not room.sockets:
        del repo.rooms[room_code]
    return room, Removal.NOTHING
