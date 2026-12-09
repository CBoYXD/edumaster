from httpx import AsyncClient

from tests.helpers import register


async def test_update_profile(client: AsyncClient) -> None:
    await register(client, 'player', 'Старий')
    await client.post(
        '/api/ratings/offline',
        json={'sessionScore': 10, 'correctCount': 1, 'answeredCount': 1, 'bestStreak': 1},
    )
    response = await client.put(
        '/api/users/me',
        json={
            'callsign': '  Новий   позивний ',
            'preferredWorld': 'tower',
            'studiedCount': 12,
            'masteredCount': 5,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body['callsign'] == 'Новий позивний'
    assert body['preferredWorld'] == 'tower'
    assert body['studiedCount'] == 12
    assert body['masteredCount'] == 5
    assert body['offline']['totalScore'] == 10

    # Persisted, and the callsign follows into the leaderboard rows.
    assert (await client.get('/api/auth/me')).json()['callsign'] == 'Новий позивний'
    board = (await client.get('/api/leaderboards/offline')).json()
    assert board['entries'][0]['callsign'] == 'Новий позивний'


async def test_partial_update_keeps_other_fields(client: AsyncClient) -> None:
    await register(client, 'player', 'Позивний')
    await client.put('/api/users/me', json={'preferredWorld': 'alchemist'})
    response = await client.put('/api/users/me', json={'studiedCount': 3})
    assert response.json()['preferredWorld'] == 'alchemist'
    assert response.json()['callsign'] == 'Позивний'


async def test_update_validation_and_auth(client: AsyncClient) -> None:
    assert (await client.put('/api/users/me', json={'callsign': 'Ok'})).status_code == 401
    await register(client, 'player')
    assert (await client.put('/api/users/me', json={'callsign': 'x'})).status_code == 400
    assert (await client.put('/api/users/me', json={'preferredWorld': 'moon'})).status_code == 400
    assert (await client.put('/api/users/me', json={'studiedCount': -1})).status_code == 400
