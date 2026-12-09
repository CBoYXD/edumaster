import asyncio
from uuid import UUID

from fastapi import FastAPI
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models.ratings import OnlineRating, TeamMatch, TeamMatchParticipant
from src.ratings.service import record_ranked_match
from src.team.schemas import TeamDefinition, TeamPlayerState, TeamRoomState
from tests.helpers import make_client, register

TEAMS = [
    TeamDefinition(id='alpha', name='Команда Альфа', color_hex='#2563EB', bg_class='bg-blue-600', score=300),
    TeamDefinition(id='omega', name='Команда Омега', color_hex='#DC2626', bg_class='bg-red-600', score=200),
]


def player(uid: str | None, team_id: str, score: int) -> TeamPlayerState:
    return TeamPlayerState(id=f'p-{uid}-{team_id}', uid=uid, callsign='X', team_id=team_id, score=score)


def room(
    players: list[TeamPlayerState],
    winner: str | None = 'alpha',
    code: str = 'ROOM01',
    seed: int = 7,
    eligible: bool = True,
    host: str | None = None,
) -> TeamRoomState:
    return TeamRoomState(
        room_code=code,
        host_id='h',
        host_uid=host,
        world='sapper',
        topic_ids=['t'],
        question_count=10,
        seed=seed,
        status='finished',
        teams=TEAMS,
        players=players,
        winner_team_id=winner,
        ranked_eligible=eligible,
    )


async def users(app: FastAPI, count: int) -> list[str]:
    ids = []
    for i in range(count):
        async with make_client(app) as http:
            ids.append(str((await register(http, f'user{i}', f'Гравець {i}'))['uid']))
    return ids


async def rating(sessionmaker: async_sessionmaker[AsyncSession], uid: str) -> OnlineRating | None:
    async with sessionmaker() as session:
        return await session.get(OnlineRating, UUID(uid))


async def test_win_loss_and_match_row(app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
    winner, loser, _ = await users(app, 3)
    state = room(
        [
            player(winner, 'alpha', 150),
            player(loser, 'omega', 90),
            player(None, 'omega', 40),
            player('nope', 'alpha', 1),
        ],
        host=winner,
    )
    await record_ranked_match(sessionmaker, state)

    won = await rating(sessionmaker, winner)
    lost = await rating(sessionmaker, loser)
    assert won and lost
    assert (won.rating_points, won.wins, won.matches_played, won.total_online_score) == (1035, 1, 1, 150)
    assert (lost.rating_points, lost.wins, lost.matches_played, lost.total_online_score) == (985, 0, 1, 90)
    assert won.callsign == 'Гравець 0'

    async with sessionmaker() as session:
        match = (await session.execute(select(TeamMatch))).scalar_one()
        assert (match.room_code, match.seed, match.world) == ('ROOM01', 7, 'sapper')
        assert (match.winner_team_id, match.winner_team_name) == ('alpha', 'Команда Альфа')
        assert (match.team_count, match.player_count, match.top_team_score) == (2, 4, 300)
        assert match.host_user_id == UUID(winner)
        participants = (await session.execute(select(TeamMatchParticipant.user_id))).scalars().all()
        assert set(participants) == {UUID(winner), UUID(loser)}


async def test_draw(app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
    a, b = await users(app, 2)
    await record_ranked_match(
        sessionmaker, room([player(a, 'alpha', 10), player(b, 'omega', 10)], winner=None)
    )
    for uid in (a, b):
        row = await rating(sessionmaker, uid)
        assert row and (row.rating_points, row.wins, row.matches_played) == (1010, 0, 1)
    async with sessionmaker() as session:
        match = (await session.execute(select(TeamMatch))).scalar_one()
        assert (match.winner_team_id, match.winner_team_name) == ('draw', 'Нічия')


async def test_idempotent_per_room_and_seed(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a, b = await users(app, 2)
    state = room([player(a, 'alpha', 10), player(b, 'omega', 5)])
    await record_ranked_match(sessionmaker, state)
    await record_ranked_match(sessionmaker, state)
    await asyncio.gather(record_ranked_match(sessionmaker, state), record_ranked_match(sessionmaker, state))
    row = await rating(sessionmaker, a)
    assert row and row.matches_played == 1 and row.rating_points == 1035
    # A different seed of the same room is a new match.
    await record_ranked_match(sessionmaker, room([player(a, 'alpha', 10)], seed=8))
    row = await rating(sessionmaker, a)
    assert row and row.matches_played == 2
    async with sessionmaker() as session:
        assert await session.scalar(select(func.count()).select_from(TeamMatch)) == 2


async def test_not_eligible_is_ignored(app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
    (a,) = await users(app, 1)
    await record_ranked_match(sessionmaker, room([player(a, 'alpha', 10)], eligible=False))
    assert await rating(sessionmaker, a) is None
    async with sessionmaker() as session:
        assert await session.scalar(select(func.count()).select_from(TeamMatch)) == 0


async def test_rating_floor(app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
    (a,) = await users(app, 1)
    await record_ranked_match(sessionmaker, room([player(a, 'omega', 1)], seed=1))
    async with sessionmaker() as session, session.begin():
        await session.execute(update(OnlineRating).values(rating_points=105))
    await record_ranked_match(sessionmaker, room([player(a, 'omega', 1)], seed=2))
    row = await rating(sessionmaker, a)
    assert row and row.rating_points == 100
    await record_ranked_match(sessionmaker, room([player(a, 'omega', 1)], seed=3))
    row = await rating(sessionmaker, a)
    assert row and row.rating_points == 100 and row.matches_played == 3
