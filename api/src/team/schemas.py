"""Battle wire models (camelCase, mirrored in frontend/src/types/battle.ts).

The view builders are the only place a live message is assembled, so they are the privacy boundary: a viewer
gets public seat info (callsign, tier, readiness, score), the current round's prompt and opaque choice IDs,
and only their own chosen answer. The answer key and other players' account IDs never appear. Players are
identified by seat index; `isYou` marks the viewer's own seat.
"""

from pydantic import Field

from src.ratings.elo import effective_elo_multiplier
from src.ratings.schemas import SettledBattle
from src.schemas import WireModel
from src.team import constants as c
from src.team.domain import Match, Round, Seat
from src.team.service import tier_for


class TeamView(WireModel):
    id: str
    name: str
    color_hex: str
    bg_class: str
    score: int
    seat_count: int


class SeatView(WireModel):
    seat_index: int
    callsign: str
    team_id: str
    tier_key: str
    tier_name: str
    rating_points: int
    ready: bool
    connected: bool
    is_host: bool
    is_you: bool
    score: int


class ChoiceView(WireModel):
    id: str
    label: str


class SeatAnswerView(WireModel):
    seat_index: int
    answered: bool
    # Revealed only after the round closes.
    correct: bool | None = None
    points: int | None = None


class RoundView(WireModel):
    index: int
    total: int
    id: str
    stem: str
    choices: list[ChoiceView]
    deadline_in_ms: int
    revealed: bool
    correct_choice_id: str | None
    my_choice_id: str | None
    excluded_choice_id: str | None = None
    seat_answers: list[SeatAnswerView] = Field(default_factory=list)


class ResultSeatView(WireModel):
    seat_index: int
    team_id: str
    score: int
    rating_delta: int
    rating_after: int


class ResultView(WireModel):
    winner_team_id: str | None
    seats: list[ResultSeatView]


class BattleView(WireModel):
    room_code: str
    seed: int
    format: str | None = None
    mode: str | None = None
    topic: str | None = None
    difficulty: str | None = None
    elo_multiplier: float = 1.0
    origin: str | None = None
    status: str
    cancel_reason: str | None = None
    seats: list[SeatView] = Field(default_factory=list)
    teams: list[TeamView] = Field(default_factory=list)
    round: RoundView | None = None
    result: ResultView | None = None
    # Remaining time of the waiting room or of the failed-settlement window.
    deadline_in_ms: int | None = None
    settle_retryable: bool = False
    you_seat_index: int | None = None
    server_now: int


class QueueView(WireModel):
    format: str
    mode: str = c.DEFAULT_MODE
    topic: str = c.DEFAULT_TOPIC
    difficulty: str = c.DEFAULT_DIFFICULTY
    elo_multiplier: float = 1.0
    expires_in_ms: int
    server_now: int


def _team_views(seats: list[Seat], score_of: dict[str, int]) -> list[TeamView]:
    presets = {team_id: (name, color, bg) for team_id, name, color, bg in c.TEAM_PRESETS}
    return [
        TeamView(
            id=team_id,
            name=presets[team_id][0],
            color_hex=presets[team_id][1],
            bg_class=presets[team_id][2],
            score=score_of.get(team_id, 0),
            seat_count=sum(1 for seat in seats if seat.team_id == team_id),
        )
        for team_id in c.TEAM_IDS
    ]


def _round_view(current: Round, match: Match, now: int, viewer_id: str | None) -> RoundView:
    seat_answers: list[SeatAnswerView] = []
    for index, seat in enumerate(match.seats):
        answer = current.answers.get(seat.user_id)
        if answer is None:
            seat_answers.append(SeatAnswerView(seat_index=index, answered=False))
        elif current.revealed:
            seat_answers.append(
                SeatAnswerView(seat_index=index, answered=True, correct=answer.correct, points=answer.points)
            )
        else:
            seat_answers.append(SeatAnswerView(seat_index=index, answered=True))
    mine = current.answers.get(viewer_id) if viewer_id is not None else None
    return RoundView(
        index=current.index,
        total=c.ROUNDS,
        id=current.id,
        stem=current.question.stem,
        choices=[ChoiceView(id=choice_id, label=label) for choice_id, label in current.choices],
        deadline_in_ms=max(0, current.deadline_ms - now),
        revealed=current.revealed,
        correct_choice_id=current.correct_choice_id if current.revealed else None,
        my_choice_id=mine.choice_id if mine is not None else None,
        excluded_choice_id=current.hints.get(viewer_id) if viewer_id is not None else None,
        seat_answers=seat_answers,
    )


def battle_view(match: Match, viewer_id: str | None, now: int) -> BattleView:
    seats = [
        SeatView(
            seat_index=index,
            callsign=seat.callsign,
            team_id=seat.team_id,
            tier_key=seat.tier_key,
            tier_name=seat.tier_name,
            rating_points=seat.rating_points,
            ready=seat.ready,
            connected=seat.connected,
            is_host=seat.user_id == match.host_id,
            is_you=seat.user_id == viewer_id,
            score=seat.score,
        )
        for index, seat in enumerate(match.seats)
    ]
    seat_index = {seat.user_id: index for index, seat in enumerate(match.seats)}
    result = None
    if match.result is not None:
        result = ResultView(
            winner_team_id=match.result.winner_team_id,
            seats=[
                ResultSeatView(
                    seat_index=seat_index[seat.user_id],
                    team_id=seat.team_id,
                    score=seat.score,
                    rating_delta=seat.rating_delta,
                    rating_after=seat.rating_after,
                )
                for seat in match.result.seats
            ],
        )
    return BattleView(
        room_code=match.room_code,
        seed=match.seed,
        format=match.format,
        mode=match.mode,
        topic=match.topic,
        difficulty=match.difficulty,
        elo_multiplier=effective_elo_multiplier(match.topic, match.difficulty),
        origin=match.origin.value,
        status=match.status.value,
        cancel_reason=match.cancel_reason,
        seats=seats,
        teams=_team_views(match.seats, {team_id: match.team_score(team_id) for team_id in c.TEAM_IDS}),
        round=_round_view(match.round, match, now, viewer_id) if match.round is not None else None,
        result=result,
        deadline_in_ms=max(0, match.deadline_ms - now) if match.deadline_ms is not None else None,
        settle_retryable=match.status.value == 'failed',
        you_seat_index=seat_index.get(viewer_id) if viewer_id is not None else None,
        server_now=now,
    )


def stored_battle_view(
    settled: SettledBattle, room_code: str, seed: int, format: str | None, viewer_id: str, now: int
) -> BattleView:
    """A finished battle rebuilt from Postgres once the in-memory room is gone (reconnect after a restart)."""
    seats = []
    for index, seat in enumerate(settled.seats):
        tier_key, tier_name = tier_for(seat.rating_after)
        seats.append(
            SeatView(
                seat_index=index,
                callsign=seat.callsign,
                team_id=seat.team_id,
                tier_key=tier_key,
                tier_name=tier_name,
                rating_points=seat.rating_after,
                ready=True,
                connected=True,
                is_host=False,
                is_you=str(seat.user_id) == viewer_id,
                score=seat.score,
            )
        )
    seat_index = {str(seat.user_id): index for index, seat in enumerate(settled.seats)}
    team_scores = {team_id: 0 for team_id in c.TEAM_IDS}
    for seat in settled.seats:
        team_scores[seat.team_id] = team_scores.get(seat.team_id, 0) + seat.score
    return BattleView(
        room_code=room_code,
        seed=seed,
        format=format,
        origin=None,
        status='finished',
        seats=seats,
        teams=[
            TeamView(
                id=team_id,
                name=name,
                color_hex=color,
                bg_class=bg,
                score=team_scores.get(team_id, 0),
                seat_count=sum(1 for seat in settled.seats if seat.team_id == team_id),
            )
            for team_id, name, color, bg in c.TEAM_PRESETS
        ],
        result=ResultView(
            winner_team_id=settled.winner_team_id,
            seats=[
                ResultSeatView(
                    seat_index=seat_index[str(seat.user_id)],
                    team_id=seat.team_id,
                    score=seat.score,
                    rating_delta=seat.rating_delta,
                    rating_after=seat.rating_after,
                )
                for seat in settled.seats
            ],
        ),
        you_seat_index=seat_index.get(viewer_id),
        server_now=now,
    )


def lost_battle_view(room_code: str, seed: int, now: int) -> BattleView:
    """Reconnect to a match that is gone and was never committed: unrated, the client must leave the match."""
    return BattleView(
        room_code=room_code, seed=seed, status='cancelled', cancel_reason='lost', server_now=now
    )


def queue_view(
    format: str, mode: str, topic: str, difficulty: str, expires_at: int, now: int
) -> QueueView:
    return QueueView(
        format=format,
        mode=mode,
        topic=topic,
        difficulty=difficulty,
        elo_multiplier=effective_elo_multiplier(topic, difficulty),
        expires_in_ms=max(0, expires_at - now),
        server_now=now,
    )
