import asyncio
import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.auth import passwords
from src.auth.schemas import LoginRequest, RegisterRequest
from src.config import get_settings
from src.database.models.users import User, UserSession
from src.exceptions import Conflict, NotAuthenticated
from src.users import repo as users_repo

SESSION_COOKIE = 'session'
TOKEN_BYTES = 32
USERNAME_TAKEN = 'Цей логін уже зайнятий'
BAD_CREDENTIALS = 'Невірний логін або пароль'


def session_max_age() -> int:
    """Session and cookie lifetime in seconds."""
    return get_settings().session_ttl_days * 24 * 60 * 60


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def create_session(session: AsyncSession, user_id: UUID) -> str:
    """Store a new session and return the raw token for the cookie. The caller commits."""
    now = datetime.now(UTC)
    # Opportunistic cleanup: drop this user's expired sessions.
    await session.execute(
        delete(UserSession).where(UserSession.user_id == user_id, UserSession.expires_at <= now)
    )
    token = secrets.token_urlsafe(TOKEN_BYTES)
    session.add(
        UserSession(
            token_hash=hash_token(token),
            user_id=user_id,
            expires_at=now + timedelta(seconds=session_max_age()),
        )
    )
    return token


async def get_user_by_token(session: AsyncSession, token: str | None) -> User | None:
    """The user owning a live session token, or None."""
    if not token:
        return None
    statement = (
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(UserSession.token_hash == hash_token(token), UserSession.expires_at > datetime.now(UTC))
    )
    return (await session.execute(statement)).scalar_one_or_none()


async def register(session: AsyncSession, data: RegisterRequest) -> tuple[User, str]:
    if await users_repo.get_by_username(session, data.username):
        raise Conflict(USERNAME_TAKEN)
    password_hash = await asyncio.to_thread(passwords.hash_password, data.password)
    user = User(username=data.username, password_hash=password_hash, callsign=data.callsign)
    session.add(user)
    try:
        await session.flush()
    except IntegrityError:
        # Lost a race with a concurrent registration of the same username.
        await session.rollback()
        raise Conflict(USERNAME_TAKEN) from None
    token = await create_session(session, user.id)
    await session.commit()
    return user, token


async def login(session: AsyncSession, data: LoginRequest) -> tuple[User, str]:
    user = await users_repo.get_by_username(session, data.username)
    stored = user.password_hash if user else passwords.dummy_hash()
    valid = await asyncio.to_thread(passwords.verify_password, data.password, stored)
    if user is None or not valid:
        raise NotAuthenticated(BAD_CREDENTIALS)
    token = await create_session(session, user.id)
    await session.commit()
    return user, token


async def logout(session: AsyncSession, token: str | None) -> None:
    if token:
        await session.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))
        await session.commit()
