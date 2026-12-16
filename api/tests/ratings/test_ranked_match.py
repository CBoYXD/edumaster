"""Ranked battle settlement against Postgres: one transaction per match, idempotent, all-or-nothing."""

import asyncio
from uuid import UUID, uuid4

import pytest
from fastapi import FastAPI
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models.ratings import OnlineRating, TeamMatch, TeamMatchParticipant
from src.ratings import repo
from src.ratings.schemas import RankedBattle, RankedSeat
from src.ratings.service import load_settled_battle, record_ranked_match
from tests.helpers import make_client, register

ALPHA = 'Команда Альфа'
OMEGA = 'Команда Омега'


async def accounts(app: FastAPI, count: int) -> list[UUID]:
    """Registers `count` fresh accounts with unique usernames (usernames are unique per database)."""
    ids: list[UUID] = []
    for _ in range(count):
        async with make_client(app) as http:
            body = await register(http, f'p{uuid4().hex[:12]}', 'Гравець')
            ids.append(UUID(str(body['uid'])))
    return ids


def battle(
    seats: list[tuple[UUID, str, int]],
    *,
    winner: str | None = 'alpha',
    code: str = 'ROOM01',
    seed: int = 7,
) -> RankedBattle:
    fmt = 'duel' if len(seats) == 2 else 'team2v2'
    return RankedBattle(
        room_code=code,
        seed=seed,
        format=fmt,
        host_user_id=seats[0][0],
        winner_team_id=winner,
        winner_team_name=ALPHA if winner == 'alpha' else OMEGA if winner == 'omega' else 'Нічия',
        top_team_score=max(score for _, _, score in seats),
        seats=tuple(
            RankedSeat(user_id=user_id, callsign=f'Гравець {index}', team_id=team, score=score)
            for index, (user_id, team, score) in enumerate(seats)
        ),
    )


async def online(sessionmaker: async_sessionmaker[AsyncSession], user_id: UUID) -> OnlineRating | None:
    async with sessionmaker() as session:
        return await session.get(OnlineRating, user_id)


async def count_rows(sessionmaker: async_sessionmaker[AsyncSession]) -> tuple[int, int]:
    async with sessionmaker() as session:
        matches = await session.scalar(select(func.count()).select_from(TeamMatch))
        participants = await session.scalar(select(func.count()).select_from(TeamMatchParticipant))
        return int(matches or 0), int(participants or 0)


async def test_duel_win_and_loss_deltas_and_stored_participants(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    winner, loser = await accounts(app, 2)
    settled = await record_ranked_match(sessionmaker, battle([(winner, 'alpha', 150), (loser, 'omega', 90)]))
    assert settled.created is True and settled.winner_team_id == 'alpha'
    by_user = {seat.user_id: seat for seat in settled.seats}
    assert (by_user[winner].rating_delta, by_user[winner].rating_after) == (20, 1020)
    assert (by_user[loser].rating_delta, by_user[loser].rating_after) == (-20, 980)

    won = await online(sessionmaker, winner)
    lost = await online(sessionmaker, loser)
    assert won and lost
    assert (won.rating_points, won.wins, won.matches_played, won.total_online_score) == (1020, 1, 1, 150)
    assert (lost.rating_points, lost.wins, lost.matches_played, lost.total_online_score) == (980, 0, 1, 90)

    async with sessionmaker() as session:
        match = (await session.execute(select(TeamMatch))).scalar_one()
        assert (match.room_code, match.seed, match.format, match.world) == ('ROOM01', 7, 'duel', None)
        assert (match.winner_team_id, match.winner_team_name) == ('alpha', ALPHA)
        assert (match.team_count, match.player_count, match.top_team_score) == (2, 2, 150)
        assert match.host_user_id == winner
        rows = {row.user_id: row for row in (await session.execute(select(TeamMatchParticipant))).scalars()}
        assert set(rows) == {winner, loser}
        assert (rows[winner].team_id, rows[winner].score, rows[winner].rating_delta) == ('alpha', 150, 20)
        assert (rows[loser].team_id, rows[loser].score, rows[loser].rating_after) == ('omega', 90, 980)


async def test_two_versus_two_win_updates_each_winning_seat_once(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a1, b1, a2, b2 = await accounts(app, 4)
    seats = [(a1, 'alpha', 200), (b1, 'omega', 120), (a2, 'alpha', 90), (b2, 'omega', 40)]
    settled = await record_ranked_match(sessionmaker, battle(seats, code='ROOM2V2'))
    assert settled.created is True
    assert len(settled.seats) == 4
    for user, expected in ((a1, 1020), (a2, 1020), (b1, 980), (b2, 980)):
        row = await online(sessionmaker, user)
        assert row is not None and row.rating_points == expected and row.matches_played == 1
    assert await count_rows(sessionmaker) == (1, 4)


async def test_draw_uses_the_draw_delta_and_is_stored_as_draw(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a, b = await accounts(app, 2)
    settled = await record_ranked_match(
        sessionmaker, battle([(a, 'alpha', 10), (b, 'omega', 10)], winner=None, code='DRAW01')
    )
    assert settled.winner_team_id is None
    for user in (a, b):
        row = await online(sessionmaker, user)
        assert row is not None and (row.rating_points, row.wins, row.matches_played) == (1000, 0, 1)
    async with sessionmaker() as session:
        match = (await session.execute(select(TeamMatch).where(TeamMatch.room_code == 'DRAW01'))).scalar_one()
        assert (match.winner_team_id, match.winner_team_name) == ('draw', 'Нічия')


async def test_rating_floor_bounds_the_stored_rating_and_the_reported_change(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    (low,) = await accounts(app, 1)
    (other,) = await accounts(app, 1)
    async with sessionmaker() as session, session.begin():
        session.add(OnlineRating(user_id=low, callsign='Гравець', rating_points=105))
        session.add(OnlineRating(user_id=other, callsign='Гравець 2', rating_points=105))
    settled = await record_ranked_match(
        sessionmaker, battle([(low, 'omega', 1), (other, 'alpha', 9)], code='FLOOR1')
    )
    loser = next(seat for seat in settled.seats if seat.user_id == low)
    assert (loser.rating_after, loser.rating_delta) == (
        100,
        -5,
    )  # the change actually made, not the nominal -20
    row = await online(sessionmaker, low)
    assert row is not None and row.rating_points == 100


async def test_accounts_without_a_rating_row_start_from_the_starting_rating(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a, b = await accounts(app, 2)
    assert await online(sessionmaker, a) is None  # registration creates no rating row; the first match does
    await record_ranked_match(sessionmaker, battle([(a, 'alpha', 5), (b, 'omega', 5)], code='FIRST1'))
    row = await online(sessionmaker, a)
    assert row is not None and row.rating_points == 1020


async def test_repeated_and_concurrent_settlements_write_one_result(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a, b = await accounts(app, 2)
    state = battle([(a, 'alpha', 10), (b, 'omega', 5)], code='DUP001')
    first = await record_ranked_match(sessionmaker, state)
    second = await record_ranked_match(sessionmaker, state)
    results = await asyncio.gather(*(record_ranked_match(sessionmaker, state) for _ in range(3)))

    assert first.created is True
    assert all(result.created is False for result in (second, *results))
    assert {seat.user_id: seat.rating_after for seat in second.seats} == {
        seat.user_id: seat.rating_after for seat in first.seats
    }
    row = await online(sessionmaker, a)
    assert row is not None and (row.rating_points, row.matches_played) == (1020, 1)
    assert await count_rows(sessionmaker) == (1, 2)


async def test_same_room_code_with_a_new_seed_is_a_new_match(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    (a,) = await accounts(app, 1)
    (b,) = await accounts(app, 1)
    await record_ranked_match(sessionmaker, battle([(a, 'alpha', 1), (b, 'omega', 0)], seed=7, code='ROOM09'))
    again = await record_ranked_match(
        sessionmaker, battle([(a, 'alpha', 1), (b, 'omega', 0)], seed=8, code='ROOM09')
    )
    assert again.created is True
    row = await online(sessionmaker, a)
    assert row is not None and row.matches_played == 2


async def test_failure_part_way_through_rolls_back_the_whole_match(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    a, b = await accounts(app, 2)
    original = repo.add_online_match
    calls = 0

    async def fail_second(*args: object, **kwargs: object) -> int:
        nonlocal calls
        calls += 1
        if calls == 2:
            raise RuntimeError('disk on fire')
        return await original(*args, **kwargs)  # type: ignore[arg-type]

    monkeypatch.setattr(repo, 'add_online_match', fail_second)
    with pytest.raises(RuntimeError):
        await record_ranked_match(sessionmaker, battle([(a, 'alpha', 1), (b, 'omega', 0)], code='FAIL01'))

    assert await count_rows(sessionmaker) == (0, 0)
    assert await online(sessionmaker, a) is None  # not even the first seat's row survived
    assert await online(sessionmaker, b) is None


async def test_failure_before_any_write_leaves_no_match(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    a, b = await accounts(app, 2)

    async def boom(*_args: object) -> dict[UUID, tuple[int, int]]:
        raise RuntimeError('lock timeout')

    monkeypatch.setattr(repo, 'lock_online_rows', boom)
    with pytest.raises(RuntimeError):
        await record_ranked_match(sessionmaker, battle([(a, 'alpha', 1), (b, 'omega', 0)], code='FAIL02'))
    assert await count_rows(sessionmaker) == (0, 0)


async def test_failed_settlement_can_be_retried_to_a_single_result(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession], monkeypatch: pytest.MonkeyPatch
) -> None:
    a, b = await accounts(app, 2)
    state = battle([(a, 'alpha', 1), (b, 'omega', 0)], code='RETRY1')

    async def boom(*_args: object) -> dict[UUID, tuple[int, int]]:
        raise RuntimeError('connection reset')

    monkeypatch.setattr(repo, 'lock_online_rows', boom)
    with pytest.raises(RuntimeError):
        await record_ranked_match(sessionmaker, state)
    monkeypatch.undo()

    settled = await record_ranked_match(sessionmaker, state)
    assert settled.created is True
    assert await count_rows(sessionmaker) == (1, 2)


async def test_stored_outcome_is_reachable_only_by_its_participants(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    a, b = await accounts(app, 2)
    stranger = uuid4()
    await record_ranked_match(sessionmaker, battle([(a, 'alpha', 3), (b, 'omega', 1)], code='LOAD01'))

    found = await load_settled_battle(sessionmaker, 'LOAD01', 7, a)
    assert found is not None
    assert found.format == 'duel' and found.winner_team_id == 'alpha'
    assert {seat.callsign for seat in found.seats} == {'Гравець 0', 'Гравець 1'}
    assert await load_settled_battle(sessionmaker, 'LOAD01', 7, stranger) is None
    assert await load_settled_battle(sessionmaker, 'LOAD01', 8, a) is None
    assert await load_settled_battle(sessionmaker, 'NOPE01', 7, a) is None


async def test_legacy_team_rows_without_a_format_are_not_battles(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    (a,) = await accounts(app, 1)
    async with sessionmaker() as session, session.begin():
        match = TeamMatch(
            room_code='LEGACY',
            world='sapper',
            seed=9,
            winner_team_id='draw',
            winner_team_name='Нічия',
            team_count=2,
            player_count=1,
            top_team_score=0,
        )
        session.add(match)
        await session.flush()
        session.add(TeamMatchParticipant(match_id=match.id, user_id=a))
    assert await load_settled_battle(sessionmaker, 'LEGACY', 9, a) is None


async def test_database_rejects_unknown_formats(
    app: FastAPI, sessionmaker: async_sessionmaker[AsyncSession]
) -> None:
    async with sessionmaker() as session:
        with pytest.raises(IntegrityError):
            async with session.begin():
                session.add(
                    TeamMatch(
                        room_code='BADFMT',
                        format='team5v5',
                        seed=1,
                        winner_team_id='draw',
                        winner_team_name='Нічия',
                        team_count=2,
                        player_count=2,
                        top_team_score=0,
                    )
                )
