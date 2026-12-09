from uuid import UUID

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.database.models.ratings import OfflineRating, OnlineRating
from src.ratings.constants import RATING_FLOOR, START_RATING


async def add_offline_session(
    session: AsyncSession,
    user_id: UUID,
    callsign: str,
    *,
    score: int,
    correct: int,
    answered: int,
    streak: int,
) -> OfflineRating:
    """Atomic upsert: totals add up, bests take the maximum, one more game played."""
    statement = insert(OfflineRating).values(
        user_id=user_id,
        callsign=callsign,
        total_score=score,
        best_score=score,
        games_played=1,
        total_correct=correct,
        total_answered=answered,
        best_streak=streak,
    )
    excluded = statement.excluded
    upsert = statement.on_conflict_do_update(
        index_elements=[OfflineRating.user_id],
        set_={
            'callsign': excluded.callsign,
            'total_score': OfflineRating.total_score + excluded.total_score,
            'best_score': func.greatest(OfflineRating.best_score, excluded.best_score),
            'games_played': OfflineRating.games_played + 1,
            'total_correct': OfflineRating.total_correct + excluded.total_correct,
            'total_answered': OfflineRating.total_answered + excluded.total_answered,
            'best_streak': func.greatest(OfflineRating.best_streak, excluded.best_streak),
            'updated_at': func.now(),
        },
    ).returning(OfflineRating)
    row: OfflineRating = (await session.execute(upsert)).scalar_one()
    return row


async def add_online_match(
    session: AsyncSession, user_id: UUID, callsign: str, *, delta: int, score: int, won: bool
) -> None:
    """Atomic upsert of one ranked match result; the rating never drops below the floor."""
    statement = insert(OnlineRating).values(
        user_id=user_id,
        callsign=callsign,
        rating_points=max(RATING_FLOOR, START_RATING + delta),
        total_online_score=score,
        wins=1 if won else 0,
        matches_played=1,
    )
    excluded = statement.excluded
    await session.execute(
        statement.on_conflict_do_update(
            index_elements=[OnlineRating.user_id],
            set_={
                'callsign': excluded.callsign,
                'rating_points': func.greatest(RATING_FLOOR, OnlineRating.rating_points + delta),
                'total_online_score': OnlineRating.total_online_score + excluded.total_online_score,
                'wins': OnlineRating.wins + excluded.wins,
                'matches_played': OnlineRating.matches_played + 1,
                'updated_at': func.now(),
            },
        )
    )
