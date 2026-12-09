from typing import Annotated

from fastapi import Depends, Request

from src.auth.service import SESSION_COOKIE, get_user_by_token
from src.database import DbSession
from src.database.models.users import User
from src.exceptions import NotAuthenticated


async def get_current_user(request: Request, session: DbSession) -> User:
    user = await get_user_by_token(session, request.cookies.get(SESSION_COOKIE))
    if user is None:
        raise NotAuthenticated
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
