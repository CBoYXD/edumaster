"""Wire models. JSON uses camelCase to match the TypeScript client (src/types/curriculum.ts)."""

from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

type RoomStatus = Literal['waiting', 'playing', 'finished']


class WireModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class TeamDefinition(WireModel):
    id: str
    name: str
    color_hex: str
    bg_class: str
    score: int = 0
    mode_progress: int = 0


class TeamPlayerState(WireModel):
    id: str
    uid: str | None
    callsign: str
    team_id: str
    score: int = 0
    solved: int = 0
    correct: int = 0
    streak: int = 0
    mode_actions_completed: int = 0
    connected: bool = True
    finished: bool = False


class TeamFeedEvent(WireModel):
    id: str
    timestamp: int
    team_id: str
    callsign: str
    text: str
    points: int


class TeamRoomState(WireModel):
    room_code: str
    host_id: str
    host_uid: str | None
    world: str
    topic_ids: list[str]
    question_count: int
    seed: int
    status: RoomStatus = 'waiting'
    teams: list[TeamDefinition]
    players: list[TeamPlayerState]
    feed: list[TeamFeedEvent] = []
    started_at: int | None = None
    finished_at: int | None = None
    winner_team_id: str | None = None
    ranked_eligible: bool = False


class OpenRoomSummary(WireModel):
    room_code: str
    host_callsign: str
    world: str
    player_count: int
    team_count: int
    question_count: int
