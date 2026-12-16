from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models.ratings import TeamMatch, TeamMatchParticipant
from src.database.models.users import User
from src.ratings import repo
from src.ratings.constants import (
    DRAW_TEAM_ID,
    MAX_ANSWERED,
    MAX_SESSION_SCORE,
    MAX_STREAK,
)
from src.ratings.elo import calculate_elo_delta
from src.ratings.schemas import OfflineResult, OfflineStats, RankedBattle, SettledBattle, SettledSeat


def clamp(value: int, low: int, high: int) -> int:
    return max(low, min(value, high))


async def record_offline_session(session: AsyncSession, user: User, result: OfflineResult) -> OfflineStats:
    answered = clamp(result.answered_count, 0, MAX_ANSWERED)
    row = await repo.add_offline_session(
        session,
        user.id,
        user.callsign,
        score=clamp(result.session_score, 0, MAX_SESSION_SCORE),
        correct=clamp(result.correct_count, 0, answered),
        answered=answered,
        streak=clamp(result.best_streak, 0, MAX_STREAK),
    )
    await session.commit()
    return OfflineStats.model_validate(row, from_attributes=True)


async def record_ranked_match(
    sessionmaker: async_sessionmaker[AsyncSession], battle: RankedBattle
) -> SettledBattle:
    """Commits one finished battle: the match row, one participant row and one rating update per seat.

    Everything happens in one transaction. A settlement of the same room code and seed is a no-op that returns
    the stored outcome, so retries and near-simultaneous settlements write each participant exactly once.
    Any failure rolls the whole transaction back: no match row and no rating change.
    """
    draw = battle.winner_team_id is None
    async with sessionmaker() as session, session.begin():
        inserted = (
            await session.execute(
                insert(TeamMatch)
                .values(
                    room_code=battle.room_code,
                    seed=battle.seed,
                    format=battle.format,
                    host_user_id=battle.host_user_id,
                    winner_team_id=DRAW_TEAM_ID if draw else battle.winner_team_id,
                    winner_team_name=battle.winner_team_name,
                    team_count=2,
                    player_count=len(battle.seats),
                    top_team_score=battle.top_team_score,
                )
                .on_conflict_do_nothing(index_elements=[TeamMatch.room_code, TeamMatch.seed])
                .returning(TeamMatch.id)
            )
        ).scalar_one_or_none()
        if inserted is None:
            return await _load_settled(session, battle.room_code, battle.seed)

        seats = sorted(battle.seats, key=lambda seat: seat.user_id)
        before = await repo.lock_online_rows(session, [(seat.user_id, seat.callsign) for seat in seats])
        team_ratings: dict[str, list[int]] = {}
        for seat in seats:
            team_ratings.setdefault(seat.team_id, []).append(before[seat.user_id][0])
        team_avg = {tid: sum(vals) / len(vals) for tid, vals in team_ratings.items() if vals}

        settled: list[SettledSeat] = []
        for seat in seats:
            player_rating, matches_played = before[seat.user_id]
            opp_ratings = [avg for tid, avg in team_avg.items() if tid != seat.team_id]
            opp_avg = sum(opp_ratings) / len(opp_ratings) if opp_ratings else float(player_rating)
            won = not draw and seat.team_id == battle.winner_team_id
            actual_score = 0.5 if draw else 1.0 if won else 0.0
            delta = calculate_elo_delta(
                player_rating,
                opp_avg,
                actual_score,
                matches_played=matches_played,
                topic=battle.topic,
                difficulty=battle.difficulty,
            )
            after = await repo.add_online_match(
                session, seat.user_id, seat.callsign, delta=delta, score=seat.score, won=won
            )
            # The starting rating is 1000 for accounts without a row; the rating floor is already in `after`.
            change = after - player_rating
            session.add(
                TeamMatchParticipant(
                    match_id=inserted,
                    user_id=seat.user_id,
                    team_id=seat.team_id,
                    callsign=seat.callsign,
                    score=seat.score,
                    rating_delta=change,
                    rating_after=after,
                )
            )
            settled.append(SettledSeat(seat.user_id, seat.callsign, seat.team_id, seat.score, change, after))
        return SettledBattle(
            created=True, format=battle.format, winner_team_id=battle.winner_team_id, seats=tuple(settled)
        )


async def _load_settled(session: AsyncSession, room_code: str, seed: int) -> SettledBattle:
    match = (
        await session.execute(
            select(TeamMatch).where(
                TeamMatch.room_code == room_code,
                TeamMatch.seed == seed,
                TeamMatch.format.is_not(None),
            )
        )
    ).scalar_one()
    rows = await session.execute(
        select(TeamMatchParticipant)
        .where(TeamMatchParticipant.match_id == match.id)
        .order_by(TeamMatchParticipant.user_id)
    )
    seats = tuple(
        SettledSeat(
            user_id=row.user_id,
            callsign=row.callsign or '',
            team_id=row.team_id or '',
            score=row.score or 0,
            rating_delta=row.rating_delta or 0,
            rating_after=row.rating_after or 0,
        )
        for row in rows.scalars()
    )
    winner = None if match.winner_team_id == DRAW_TEAM_ID else match.winner_team_id
    return SettledBattle(created=False, format=match.format, winner_team_id=winner, seats=seats)


async def load_settled_battle(
    sessionmaker: async_sessionmaker[AsyncSession], room_code: str, seed: int, user_id: UUID
) -> SettledBattle | None:
    """A committed battle the account took part in, or None (also for unknown or foreign matches)."""
    async with sessionmaker() as session:
        participated = await session.scalar(
            select(TeamMatchParticipant.user_id)
            .join(TeamMatch, TeamMatch.id == TeamMatchParticipant.match_id)
            .where(
                TeamMatch.room_code == room_code,
                TeamMatch.seed == seed,
                TeamMatch.format.is_not(None),
                TeamMatchParticipant.user_id == user_id,
            )
        )
        if participated is None:
            return None
        return await _load_settled(session, room_code, seed)
