"""In-memory room store. Rooms live only as long as the process; nothing is persisted."""

from dataclasses import dataclass, field
from time import time
from typing import Protocol

from src.team.schemas import TeamRoomState


class Sender(Protocol):
    async def send_json(self, data: object) -> None: ...


@dataclass
class Room:
    state: TeamRoomState
    sockets: dict[str, Sender] = field(default_factory=dict)
    created_at: float = field(default_factory=time)


rooms: dict[str, Room] = {}
