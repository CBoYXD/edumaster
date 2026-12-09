from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.database.models.ratings import OfflineRating, OnlineRating
from src.database.models.users import User


async def get_by_username(session: AsyncSession, username: str) -> User | None:
    return (await session.execute(select(User).where(User.username == username))).scalar_one_or_none()


async def get_by_id(session: AsyncSession, user_id: UUID) -> User | None:
    return await session.get(User, user_id)


async def get_offline_rating(session: AsyncSession, user_id: UUID) -> OfflineRating | None:
    return await session.get(OfflineRating, user_id)


async def get_online_rating(session: AsyncSession, user_id: UUID) -> OnlineRating | None:
    return await session.get(OnlineRating, user_id)


async def rename_in_ratings(session: AsyncSession, user_id: UUID, callsign: str) -> None:
    """Keep the denormalised callsign of both rating rows in step with the profile."""
    for model in (OfflineRating, OnlineRating):
        await session.execute(update(model).where(model.user_id == user_id).values(callsign=callsign))
