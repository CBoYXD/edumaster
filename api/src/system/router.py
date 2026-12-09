from fastapi import APIRouter
from pydantic import BaseModel

from src.team import repo

router = APIRouter(tags=['system'])


class HealthResponse(BaseModel):
    ok: bool
    activeRooms: int


@router.get('/health')
async def health() -> HealthResponse:
    return HealthResponse(ok=True, activeRooms=len(repo.rooms))
