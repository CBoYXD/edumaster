"""Database harness (a pytest plugin, registered in api/conftest.py).

Each run creates its own database on the TEST_DATABASE_URL server, migrates it with Alembic, drops it on exit.
"""

import os
import secrets
from argparse import Namespace
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import psycopg
import pytest
from alembic import command
from alembic.config import Config as AlembicConfig
from psycopg import sql
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from src.database import create_engine_and_sessionmaker

API_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_URL = 'postgresql+psycopg://postgres:test@127.0.0.1:55432/postgres'
TABLES = 'team_match_participants, team_matches, online_ratings, offline_ratings, sessions, users'


def _unique_url() -> str:
    base = make_url(os.environ.get('TEST_DATABASE_URL', DEFAULT_URL))
    name = f'mogformulas_test_{os.getpid()}_{secrets.token_hex(4)}'
    return base.set(database=name).render_as_string(hide_password=False)


def _maintenance_url(url: str) -> str:
    """libpq URL of the `postgres` database on the same server."""
    return (
        make_url(url).set(drivername='postgresql', database='postgres').render_as_string(hide_password=False)
    )


@pytest.fixture(scope='session')
def database_url() -> Iterator[str]:
    url = _unique_url()
    name = make_url(url).database
    assert name
    created = False
    try:
        with psycopg.connect(_maintenance_url(url), autocommit=True) as conn:
            conn.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
            created = True
        config = AlembicConfig(str(API_ROOT / 'alembic.ini'))
        config.cmd_opts = Namespace(x=[f'url={url}'])
        command.upgrade(config, 'head')
        yield url
    finally:
        if created:
            with psycopg.connect(_maintenance_url(url), autocommit=True) as conn:
                conn.execute(sql.SQL('DROP DATABASE {} WITH (FORCE)').format(sql.Identifier(name)))


@pytest.fixture
async def engine(database_url: str) -> AsyncIterator[AsyncEngine]:
    engine, _ = create_engine_and_sessionmaker(database_url)
    async with engine.begin() as conn:
        await conn.execute(text(f'TRUNCATE {TABLES} CASCADE'))
    yield engine
    await engine.dispose()


@pytest.fixture
def sessionmaker(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(engine, expire_on_commit=False, autoflush=False)
