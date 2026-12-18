"""Schema migrations on scratch databases: legacy rows at baseline, the upgrade, and the reverse path.

Each test gets its own database on the test server, so the shared harness database is never touched.
Alembic's environment runs its own event loop, so these tests are synchronous.
"""

from argparse import Namespace
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from uuid import uuid4

import psycopg
import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config as AlembicConfig
from alembic.migration import MigrationContext
from psycopg import sql
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

import src.database.models.ratings
import src.database.models.users  # noqa: F401 - registers the account tables on Base.metadata
from src.database.core import Base

API_ROOT = Path(__file__).resolve().parents[2]
BASELINE = '001_baseline'
HEAD = 'head'


def libpq_url(url: str, database: str | None = None) -> str:
    """psycopg takes a plain libpq URL; the SQLAlchemy driver prefix is dropped."""
    parsed = make_url(url).set(drivername='postgresql')
    if database is not None:
        parsed = parsed.set(database=database)
    return parsed.render_as_string(hide_password=False)


@pytest.fixture
def migration_url(database_url: str) -> Iterator[str]:
    name = f'mogformulas_mig_{uuid4().hex[:12]}'
    maintenance = libpq_url(database_url, 'postgres')
    with psycopg.connect(maintenance, autocommit=True) as conn:
        conn.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
    try:
        yield make_url(database_url).set(database=name).render_as_string(hide_password=False)
    finally:
        with psycopg.connect(maintenance, autocommit=True) as conn:
            conn.execute(sql.SQL('DROP DATABASE {} WITH (FORCE)').format(sql.Identifier(name)))


def alembic_config(url: str) -> AlembicConfig:
    config = AlembicConfig(str(API_ROOT / 'alembic.ini'))
    config.cmd_opts = Namespace(x=[f'url={url}'])
    return config


def run(url: str, statement: str, params: tuple[Any, ...] = ()) -> None:
    with psycopg.connect(libpq_url(url), autocommit=True) as conn:
        conn.execute(statement, params)


def fetch(url: str, statement: str, params: tuple[Any, ...] = ()) -> list[tuple[Any, ...]]:
    with psycopg.connect(libpq_url(url), autocommit=True) as conn:
        return conn.execute(statement, params).fetchall()


def seed_legacy_rows(url: str) -> dict[str, str]:
    """Baseline-schema rows: an account with its session and ratings, and one legacy ranked match."""
    user_id, match_id = str(uuid4()), str(uuid4())
    run(
        url,
        'INSERT INTO users (id, username, password_hash, callsign) VALUES (%s, %s, %s, %s)',
        (user_id, 'legacy_user', 'argon2-hash', 'Ветеран'),
    )
    run(
        url,
        'INSERT INTO sessions (id, token_hash, user_id, expires_at)'
        " VALUES (%s, %s, %s, now() + interval '1 day')",
        (str(uuid4()), 'legacy-token-hash', user_id),
    )
    run(
        url,
        'INSERT INTO offline_ratings (user_id, callsign, total_score, games_played) VALUES (%s, %s, 900, 4)',
        (user_id, 'Ветеран'),
    )
    run(
        url,
        'INSERT INTO online_ratings'
        ' (user_id, callsign, rating_points, total_online_score, wins, matches_played)'
        ' VALUES (%s, %s, 1100, 480, 3, 5)',
        (user_id, 'Ветеран'),
    )
    run(
        url,
        'INSERT INTO team_matches (id, room_code, world, seed, host_user_id,'
        ' winner_team_id, winner_team_name, team_count, player_count, top_team_score)'
        " VALUES (%s, 'LEGACY1', 'sapper', 7, %s, 'alpha', 'Команда Альфа', 2, 2, 300)",
        (match_id, user_id),
    )
    run(
        url,
        'INSERT INTO team_match_participants (match_id, user_id) VALUES (%s, %s)',
        (match_id, user_id),
    )
    return {'user': user_id, 'match': match_id}


def test_upgrade_from_baseline_keeps_accounts_ratings_and_legacy_matches(migration_url: str) -> None:
    config = alembic_config(migration_url)
    command.upgrade(config, BASELINE)
    seeded = seed_legacy_rows(migration_url)

    command.upgrade(config, HEAD)

    assert fetch(migration_url, 'SELECT username, callsign FROM users WHERE id = %s', (seeded['user'],)) == [
        ('legacy_user', 'Ветеран')
    ]
    assert fetch(
        migration_url,
        'SELECT rating_points, total_online_score, wins, matches_played'
        ' FROM online_ratings WHERE user_id = %s',
        (seeded['user'],),
    ) == [(1100, 480, 3, 5)]
    assert fetch(
        migration_url,
        'SELECT total_score, games_played FROM offline_ratings WHERE user_id = %s',
        (seeded['user'],),
    ) == [(900, 4)]
    assert fetch(migration_url, 'SELECT count(*) FROM sessions WHERE user_id = %s', (seeded['user'],)) == [
        (1,)
    ]
    assert fetch(
        migration_url,
        'SELECT world, format, winner_team_id, player_count FROM team_matches WHERE id = %s',
        (seeded['match'],),
    ) == [('sapper', None, 'alpha', 2)]
    assert fetch(
        migration_url,
        'SELECT team_id, callsign, score, rating_delta, rating_after'
        ' FROM team_match_participants WHERE match_id = %s',
        (seeded['match'],),
    ) == [(None, None, None, None, None)]


def test_downgrade_and_upgrade_again_keeps_rating_and_legacy_data(migration_url: str) -> None:
    config = alembic_config(migration_url)
    command.upgrade(config, BASELINE)
    seeded = seed_legacy_rows(migration_url)
    command.upgrade(config, HEAD)

    command.downgrade(config, BASELINE)
    assert fetch(
        migration_url, 'SELECT rating_points FROM online_ratings WHERE user_id = %s', (seeded['user'],)
    ) == [(1100,)]
    assert fetch(migration_url, 'SELECT world FROM team_matches WHERE id = %s', (seeded['match'],)) == [
        ('sapper',)
    ]

    command.upgrade(config, HEAD)
    assert fetch(migration_url, 'SELECT username FROM users WHERE id = %s', (seeded['user'],)) == [
        ('legacy_user',)
    ]


def test_downgrade_keeps_battle_ratings_and_fills_the_world_placeholder(migration_url: str) -> None:
    config = alembic_config(migration_url)
    command.upgrade(config, HEAD)
    user_id, match_id = str(uuid4()), str(uuid4())
    run(
        migration_url,
        'INSERT INTO users (id, username, password_hash, callsign) VALUES (%s, %s, %s, %s)',
        (user_id, 'battle_user', 'argon2-hash', 'Боєць'),
    )
    run(
        migration_url,
        'INSERT INTO online_ratings (user_id, callsign, rating_points) VALUES (%s, %s, 1035)',
        (user_id, 'Боєць'),
    )
    run(
        migration_url,
        'INSERT INTO team_matches (id, room_code, world, seed, format, winner_team_id, winner_team_name,'
        ' team_count, player_count, top_team_score)'
        " VALUES (%s, 'BATTLE1', NULL, 9, 'duel', 'alpha', 'Команда Альфа', 2, 2, 800)",
        (match_id,),
    )

    command.downgrade(config, BASELINE)
    assert fetch(migration_url, 'SELECT world FROM team_matches WHERE id = %s', (match_id,)) == [('sapper',)]
    assert fetch(
        migration_url, 'SELECT rating_points FROM online_ratings WHERE user_id = %s', (user_id,)
    ) == [(1035,)]


def test_format_check_rejects_unknown_battle_formats(migration_url: str) -> None:
    command.upgrade(alembic_config(migration_url), HEAD)
    with pytest.raises(psycopg.errors.CheckViolation):
        run(
            migration_url,
            'INSERT INTO team_matches (id, room_code, world, seed, format, winner_team_id, winner_team_name,'
            ' team_count, player_count, top_team_score)'
            " VALUES (%s, 'BAD', NULL, 1, 'arena', 'alpha', 'Команда Альфа', 2, 2, 1)",
            (str(uuid4()),),
        )


def test_schema_at_head_matches_the_models(migration_url: str) -> None:
    command.upgrade(alembic_config(migration_url), HEAD)
    engine = create_engine(migration_url)
    try:
        with engine.connect() as connection:
            differences = compare_metadata(MigrationContext.configure(connection), Base.metadata)
    finally:
        engine.dispose()
    assert differences == []
