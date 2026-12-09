from sqlalchemy.ext.asyncio import AsyncSession

from src.database.models.users import User
from src.ratings.schemas import OfflineStats, OnlineStats
from src.users import repo
from src.users.constants import MAX_COUNT
from src.users.schemas import PlayerAccount, ProfileUpdate


async def build_account(session: AsyncSession, user: User) -> PlayerAccount:
    """The account with its rating summaries; missing rating rows read as zeros / 1000 points."""
    offline_row = await repo.get_offline_rating(session, user.id)
    online_row = await repo.get_online_rating(session, user.id)
    return PlayerAccount(
        uid=str(user.id),
        username=user.username,
        callsign=user.callsign,
        preferred_world=user.preferred_world,
        studied_count=user.studied_count,
        mastered_count=user.mastered_count,
        offline=OfflineStats.model_validate(offline_row, from_attributes=True)
        if offline_row
        else OfflineStats(),
        online=OnlineStats.model_validate(online_row, from_attributes=True) if online_row else OnlineStats(),
    )


async def update_profile(session: AsyncSession, user: User, data: ProfileUpdate) -> PlayerAccount:
    if data.callsign is not None and data.callsign != user.callsign:
        user.callsign = data.callsign
        await repo.rename_in_ratings(session, user.id, data.callsign)
    if data.preferred_world is not None:
        user.preferred_world = data.preferred_world
    if data.studied_count is not None:
        user.studied_count = min(data.studied_count, MAX_COUNT)
    if data.mastered_count is not None:
        user.mastered_count = min(data.mastered_count, MAX_COUNT)
    await session.commit()
    return await build_account(session, user)
