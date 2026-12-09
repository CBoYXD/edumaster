from httpx import AsyncClient

from tests.helpers import register


def payload(score: int, correct: int, answered: int, streak: int) -> dict[str, int]:
    return {'sessionScore': score, 'correctCount': correct, 'answeredCount': answered, 'bestStreak': streak}


async def test_requires_auth(client: AsyncClient) -> None:
    assert (await client.post('/api/ratings/offline', json=payload(1, 1, 1, 1))).status_code == 401


async def test_accumulates_sessions(client: AsyncClient) -> None:
    await register(client, 'player')
    first = await client.post('/api/ratings/offline', json=payload(100, 8, 10, 4))
    assert first.status_code == 200
    assert first.json() == {
        'totalScore': 100,
        'bestScore': 100,
        'gamesPlayed': 1,
        'totalCorrect': 8,
        'totalAnswered': 10,
        'bestStreak': 4,
    }
    second = await client.post('/api/ratings/offline', json=payload(60, 5, 6, 9))
    assert second.json() == {
        'totalScore': 160,
        'bestScore': 100,
        'gamesPlayed': 2,
        'totalCorrect': 13,
        'totalAnswered': 16,
        'bestStreak': 9,
    }
    assert (await client.get('/api/auth/me')).json()['offline'] == second.json()


async def test_clamps_inputs(client: AsyncClient) -> None:
    await register(client, 'player')
    response = await client.post('/api/ratings/offline', json=payload(5_000_000, 900, 800, 9999))
    assert response.json() == {
        'totalScore': 1_000_000,
        'bestScore': 1_000_000,
        'gamesPlayed': 1,
        'totalCorrect': 500,
        'totalAnswered': 500,
        'bestStreak': 500,
    }
    negative = await client.post('/api/ratings/offline', json=payload(-5, -3, -1, -2))
    assert negative.json()['totalScore'] == 1_000_000
    assert negative.json()['gamesPlayed'] == 2
    assert negative.json()['totalAnswered'] == 500
