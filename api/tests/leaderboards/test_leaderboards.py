from uuid import UUID

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.ratings import repo
from tests.helpers import make_client, register


async def play(app: FastAPI, username: str, callsign: str, score: int) -> str:
    async with make_client(app) as http:
        uid = str((await register(http, username, callsign))['uid'])
        response = await http.post(
            '/api/ratings/offline',
            json={'sessionScore': score, 'correctCount': 1, 'answeredCount': 2, 'bestStreak': 1},
        )
        assert response.status_code == 200
        return uid


async def test_offline_leaderboard_order_and_limit(app: FastAPI, client: AsyncClient) -> None:
    assert (await client.get('/api/leaderboards/offline')).json() == {'entries': []}
    low = await play(app, 'low', 'Низький', 10)
    high = await play(app, 'high', 'Високий', 500)
    tie_a = await play(app, 'tie-a', 'Рівний А', 100)
    tie_b = await play(app, 'tie-b', 'Рівний Б', 100)

    # Public: no session needed.
    response = await client.get('/api/leaderboards/offline')
    assert response.status_code == 200
    entries = response.json()['entries']
    assert [e['callsign'] for e in entries[:1]] == ['Високий']
    assert entries[-1]['uid'] == low
    assert [e['uid'] for e in entries[1:3]] == sorted([tie_a, tie_b])
    assert set(entries[0]) == {
        'uid',
        'callsign',
        'totalScore',
        'bestScore',
        'gamesPlayed',
        'totalCorrect',
        'totalAnswered',
        'bestStreak',
    }
    assert entries[0]['uid'] == high

    limited = (await client.get('/api/leaderboards/offline', params={'limit': 2})).json()['entries']
    assert len(limited) == 2
    # Limits above 50 are clamped rather than rejected.
    assert (await client.get('/api/leaderboards/offline', params={'limit': 500})).status_code == 200


async def test_online_leaderboard_order(
    app: FastAPI, client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a = await play(app, 'user-a', 'Гравець А', 1)
    b = await play(app, 'user-b', 'Гравець Б', 1)
    c = await play(app, 'user-c', 'Гравець В', 1)
    async with sessionmaker() as session, session.begin():
        await repo.add_online_match(session, UUID(a), 'Гравець А', delta=35, score=100, won=True)
        await repo.add_online_match(session, UUID(b), 'Гравець Б', delta=-15, score=50, won=False)
        await repo.add_online_match(session, UUID(c), 'Гравець В', delta=10, score=70, won=False)
    response = await client.get('/api/leaderboards/online')
    assert response.status_code == 200
    entries = response.json()['entries']
    assert [e['uid'] for e in entries] == [a, c, b]
    assert entries[0] == {
        'uid': a,
        'callsign': 'Гравець А',
        'ratingPoints': 1035,
        'totalOnlineScore': 100,
        'wins': 1,
        'matchesPlayed': 1,
    }
