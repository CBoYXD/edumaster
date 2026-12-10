from fastapi import APIRouter, Request
from pydantic import BaseModel

router = APIRouter(tags=['system'])


class HealthResponse(BaseModel):
    ok: bool
    activeRooms: int


@router.get('/health')
async def health(request: Request) -> HealthResponse:
    hub = request.app.state.hub
    return HealthResponse(ok=True, activeRooms=len(hub.store.rooms))
