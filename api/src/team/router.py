from fastapi import APIRouter

from src.team import repo
from src.team.constants import DEFAULT_HOST_CALLSIGN
from src.team.schemas import OpenRoomSummary, WireModel

router = APIRouter(tags=['team'])


class OpenRoomsResponse(WireModel):
    rooms: list[OpenRoomSummary]


@router.get('/rooms', response_model=OpenRoomsResponse, response_model_by_alias=True)
async def list_open_rooms() -> OpenRoomsResponse:
    """Waiting rooms that still have players."""
    open_rooms: list[OpenRoomSummary] = []
    for room in repo.rooms.values():
        state = room.state
        if state.status != 'waiting' or not state.players:
            continue
        host = next((p for p in state.players if p.id == state.host_id), state.players[0])
        open_rooms.append(
            OpenRoomSummary(
                room_code=state.room_code,
                host_callsign=host.callsign or DEFAULT_HOST_CALLSIGN,
                world=state.world,
                player_count=len(state.players),
                team_count=len(state.teams),
                question_count=state.question_count,
            )
        )
    return OpenRoomsResponse(rooms=open_rooms)
