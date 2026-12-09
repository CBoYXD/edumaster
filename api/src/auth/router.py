from typing import Annotated

from fastapi import APIRouter, Cookie, Response, status

from src.auth import service
from src.auth.dependencies import CurrentUser
from src.auth.schemas import LoginRequest, RegisterRequest
from src.auth.service import SESSION_COOKIE
from src.config import get_settings
from src.database import DbSession
from src.users.schemas import PlayerAccount
from src.users.service import build_account

router = APIRouter(prefix='/auth', tags=['auth'])


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=service.session_max_age(),
        path='/',
        httponly=True,
        samesite='lax',
        secure=get_settings().cookie_secure,
    )


@router.post('/register', status_code=status.HTTP_201_CREATED)
async def register(data: RegisterRequest, response: Response, session: DbSession) -> PlayerAccount:
    user, token = await service.register(session, data)
    _set_cookie(response, token)
    return await build_account(session, user)


@router.post('/login')
async def login(data: LoginRequest, response: Response, session: DbSession) -> PlayerAccount:
    user, token = await service.login(session, data)
    _set_cookie(response, token)
    return await build_account(session, user)


@router.post('/logout', status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    response: Response, session: DbSession, token: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None
) -> None:
    await service.logout(session, token)
    response.delete_cookie(
        SESSION_COOKIE, path='/', httponly=True, samesite='lax', secure=get_settings().cookie_secure
    )


@router.get('/me')
async def me(user: CurrentUser, session: DbSession) -> PlayerAccount:
    return await build_account(session, user)
