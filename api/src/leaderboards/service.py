from sqlalchemy.ext.asyncio import AsyncSession

from src.leaderboards import repo
from src.leaderboards.schemas import OfflineEntry, OfflineLeaderboard, OnlineEntry, OnlineLeaderboard

MAX_LIMIT = 50


def clamp_limit(limit: int) -> int:
    return max(1, min(limit, MAX_LIMIT))


async def offline_leaderboard(session: AsyncSession, limit: int) -> OfflineLeaderboard:
    rows = await repo.top_offline(session, clamp_limit(limit))
    return OfflineLeaderboard(
        entries=[
            OfflineEntry(
                uid=str(row.user_id),
                callsign=row.callsign,
                total_score=row.total_score,
                best_score=row.best_score,
                games_played=row.games_played,
                total_correct=row.total_correct,
                total_answered=row.total_answered,
                best_streak=row.best_streak,
            )
            for row in rows
        ]
    )


async def online_leaderboard(session: AsyncSession, limit: int) -> OnlineLeaderboard:
    rows = await repo.top_online(session, clamp_limit(limit))
    return OnlineLeaderboard(
        entries=[
            OnlineEntry(
                uid=str(row.user_id),
                callsign=row.callsign,
                rating_points=row.rating_points,
                total_online_score=row.total_online_score,
                wins=row.wins,
                matches_played=row.matches_played,
            )
            for row in rows
        ]
    )
