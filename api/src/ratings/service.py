from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models.ratings import TeamMatch, TeamMatchParticipant
from src.database.models.users import User
from src.ratings import repo
from src.ratings.constants import (
    DRAW_DELTA,
    DRAW_TEAM_ID,
    DRAW_TEAM_NAME,
    LOSS_DELTA,
    MAX_ANSWERED,
    MAX_SESSION_SCORE,
    MAX_STREAK,
    WIN_DELTA,
)
from src.ratings.schemas import OfflineResult, OfflineStats
from src.team.schemas import TeamPlayerState, TeamRoomState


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


def _parse_uid(uid: str | None) -> UUID | None:
    try:
        return UUID(uid) if uid else None
    except ValueError:
        return None


async def record_ranked_match(sessionmaker: async_sessionmaker[AsyncSession], state: TeamRoomState) -> None:
    """Apply a finished ranked room to online ratings, once per (room code, seed), in one transaction."""
    if not state.ranked_eligible:
        return
    async with sessionmaker() as session, session.begin():
        # Only real accounts are rated; the first player per account counts.
        players: dict[UUID, TeamPlayerState] = {}
        for player in state.players:
            user_id = _parse_uid(player.uid)
            if user_id is not None:
                players.setdefault(user_id, player)
        host_id = _parse_uid(state.host_uid)
        known: dict[UUID, User] = {}
        wanted = set(players) | ({host_id} if host_id else set())
        if wanted:
            rows = await session.execute(select(User).where(User.id.in_(wanted)))
            known = {user.id: user for user in rows.scalars()}
        users = {user_id: user for user_id, user in known.items() if user_id in players}

        draw = state.winner_team_id is None
        winner_name = DRAW_TEAM_NAME
        if state.winner_team_id is not None:
            winner_name = next(
                (t.name for t in state.teams if t.id == state.winner_team_id), state.winner_team_id
            )
        match_id = (
            await session.execute(
                insert(TeamMatch)
                .values(
                    room_code=state.room_code,
                    world=state.world,
                    seed=state.seed,
                    host_user_id=host_id if host_id in known else None,
                    winner_team_id=DRAW_TEAM_ID if draw else state.winner_team_id,
                    winner_team_name=winner_name,
                    team_count=len(state.teams),
                    player_count=len(state.players),
                    top_team_score=max((t.score for t in state.teams), default=0),
                )
                .on_conflict_do_nothing(index_elements=[TeamMatch.room_code, TeamMatch.seed])
                .returning(TeamMatch.id)
            )
        ).scalar_one_or_none()
        if match_id is None:
            return  # Already recorded.

        # Fixed order keeps concurrent matches from deadlocking on shared players.
        for user_id in sorted(users):
            player = players[user_id]
            won = not draw and state.winner_team_id == player.team_id
            delta = DRAW_DELTA if draw else WIN_DELTA if won else LOSS_DELTA
            await repo.add_online_match(
                session, user_id, users[user_id].callsign, delta=delta, score=player.score, won=won
            )
            session.add(TeamMatchParticipant(match_id=match_id, user_id=user_id))
