from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

PASSWORD = 'correct-horse'


def make_client(app: FastAPI) -> AsyncClient:
    """A client with its own cookie jar."""
    return AsyncClient(transport=ASGITransport(app=app), base_url='http://testserver')


async def register(client: AsyncClient, username: str, callsign: str = 'Тест') -> dict[str, object]:
    response = await client.post(
        '/api/auth/register', json={'username': username, 'password': PASSWORD, 'callsign': callsign}
    )
    assert response.status_code == 201, response.text
    return dict(response.json())
