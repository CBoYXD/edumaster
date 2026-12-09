from datetime import UTC, datetime, timedelta

from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.auth import passwords
from src.auth.service import SESSION_COOKIE, get_user_by_token
from src.database.models.users import UserSession
from tests.helpers import PASSWORD, make_client, register


async def test_register_returns_account_and_sets_cookie(client: AsyncClient) -> None:
    response = await client.post(
        '/api/auth/register', json={'username': 'Ivan_1', 'password': PASSWORD, 'callsign': '  Іван   Тест '}
    )
    assert response.status_code == 201
    body = response.json()
    assert body['username'] == 'ivan_1'
    assert body['callsign'] == 'Іван Тест'
    assert body['preferredWorld'] == 'sapper'
    assert body['offline'] == {
        'totalScore': 0,
        'bestScore': 0,
        'gamesPlayed': 0,
        'totalCorrect': 0,
        'totalAnswered': 0,
        'bestStreak': 0,
    }
    assert body['online'] == {'ratingPoints': 1000, 'totalOnlineScore': 0, 'wins': 0, 'matchesPlayed': 0}
    cookie = response.headers['set-cookie']
    assert cookie.startswith(f'{SESSION_COOKIE}=')
    assert 'HttpOnly' in cookie
    assert 'SameSite=lax' in cookie
    assert f'Max-Age={30 * 24 * 3600}' in cookie
    assert 'Secure' not in cookie
    assert 'password' not in response.text


async def test_register_duplicate_username_is_case_insensitive(client: AsyncClient) -> None:
    await register(client, 'taken')
    response = await client.post(
        '/api/auth/register', json={'username': 'TAKEN', 'password': PASSWORD, 'callsign': 'Другий'}
    )
    assert response.status_code == 409
    assert response.json() == {'error': 'Цей логін уже зайнятий'}


async def test_register_validation(client: AsyncClient) -> None:
    for payload, message in [
        ({'username': 'ab', 'password': PASSWORD, 'callsign': 'Ok'}, 'Логін'),
        ({'username': 'bad name', 'password': PASSWORD, 'callsign': 'Ok'}, 'Логін'),
        ({'username': 'good', 'password': 'short', 'callsign': 'Ok'}, 'Пароль'),
        ({'username': 'good', 'password': 'x' * 129, 'callsign': 'Ok'}, 'Пароль'),
        ({'username': 'good', 'password': PASSWORD, 'callsign': ' a '}, 'Позивний'),
        ({'username': 'good', 'password': PASSWORD, 'callsign': 'a' * 25}, 'Позивний'),
    ]:
        response = await client.post('/api/auth/register', json=payload)
        assert response.status_code == 400, payload
        assert message in response.json()['error']


async def test_login_me_logout(app: FastAPI, client: AsyncClient) -> None:
    await register(client, 'player')
    async with make_client(app) as other:
        assert (await other.get('/api/auth/me')).status_code == 401
        response = await other.post('/api/auth/login', json={'username': 'PLAYER', 'password': PASSWORD})
        assert response.status_code == 200
        assert response.json()['username'] == 'player'
        me = await other.get('/api/auth/me')
        assert me.status_code == 200
        assert me.json()['uid'] == response.json()['uid']

        logout = await other.post('/api/auth/logout')
        assert logout.status_code == 204
        assert (await other.get('/api/auth/me')).status_code == 401
    # The first client's own session is unaffected.
    assert (await client.get('/api/auth/me')).status_code == 200


async def test_login_failure_is_generic(client: AsyncClient) -> None:
    await register(client, 'player')
    wrong = await client.post('/api/auth/login', json={'username': 'player', 'password': 'wrong-password'})
    missing = await client.post('/api/auth/login', json={'username': 'nobody', 'password': 'wrong-password'})
    assert wrong.status_code == missing.status_code == 401
    assert wrong.json() == missing.json() == {'error': 'Невірний логін або пароль'}


async def test_me_requires_session(client: AsyncClient) -> None:
    response = await client.get('/api/auth/me')
    assert response.status_code == 401
    assert 'error' in response.json()
    client.cookies.set(SESSION_COOKIE, 'garbage')
    assert (await client.get('/api/auth/me')).status_code == 401


async def test_expired_session_is_rejected(
    client: AsyncClient, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    await register(client, 'player')
    token = client.cookies[SESSION_COOKIE]
    async with sessionmaker() as session:
        assert await get_user_by_token(session, token) is not None
        assert await get_user_by_token(session, None) is None
        await session.execute(update(UserSession).values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
        await session.commit()
        assert await get_user_by_token(session, token) is None
    assert (await client.get('/api/auth/me')).status_code == 401


def test_password_hashing() -> None:
    stored = passwords.hash_password(PASSWORD)
    assert stored.startswith('scrypt$')
    assert passwords.verify_password(PASSWORD, stored)
    assert not passwords.verify_password('other-password', stored)
    assert stored != passwords.hash_password(PASSWORD)  # per-user random salt
    assert not passwords.verify_password(PASSWORD, 'garbage')
