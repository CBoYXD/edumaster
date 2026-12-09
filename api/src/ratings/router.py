from fastapi import APIRouter

from src.auth.dependencies import CurrentUser
from src.database import DbSession
from src.ratings import service
from src.ratings.schemas import OfflineResult, OfflineStats

router = APIRouter(prefix='/ratings', tags=['ratings'])


@router.post('/offline')
async def submit_offline(data: OfflineResult, user: CurrentUser, session: DbSession) -> OfflineStats:
    return await service.record_offline_session(session, user, data)
