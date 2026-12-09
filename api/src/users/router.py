from fastapi import APIRouter

from src.auth.dependencies import CurrentUser
from src.database import DbSession
from src.users import service
from src.users.schemas import PlayerAccount, ProfileUpdate

router = APIRouter(prefix='/users', tags=['users'])


@router.put('/me')
async def update_me(data: ProfileUpdate, user: CurrentUser, session: DbSession) -> PlayerAccount:
    return await service.update_profile(session, user, data)
