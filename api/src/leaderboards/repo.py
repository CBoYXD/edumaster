from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.database.models.ratings import OfflineRating, OnlineRating


async def top_offline(session: AsyncSession, limit: int) -> list[OfflineRating]:
    statement = (
        select(OfflineRating).order_by(OfflineRating.total_score.desc(), OfflineRating.user_id).limit(limit)
    )
    return list((await session.execute(statement)).scalars())


async def top_online(session: AsyncSession, limit: int) -> list[OnlineRating]:
    statement = (
        select(OnlineRating).order_by(OnlineRating.rating_points.desc(), OnlineRating.user_id).limit(limit)
    )
    return list((await session.execute(statement)).scalars())
