from dataclasses import dataclass
from uuid import UUID

from src.schemas import WireModel


class OfflineStats(WireModel):
    total_score: int = 0
    best_score: int = 0
    games_played: int = 0
    total_correct: int = 0
    total_answered: int = 0
    best_streak: int = 0


class OnlineStats(WireModel):
    rating_points: int = 1000
    total_online_score: int = 0
    wins: int = 0
    matches_played: int = 0


class OfflineResult(WireModel):
    """One finished offline session as reported by the client; values are clamped server-side."""

    session_score: int
    correct_count: int
    answered_count: int
    best_streak: int


@dataclass(frozen=True)
class RankedSeat:
    """One finished seat as the battle server saw it. Scores are server-derived, never client-reported."""

    user_id: UUID
    callsign: str
    team_id: str
    score: int


@dataclass(frozen=True)
class RankedBattle:
    room_code: str
    seed: int
    format: str
    host_user_id: UUID | None
    # None for a draw.
    winner_team_id: str | None
    winner_team_name: str
    top_team_score: int
    seats: tuple[RankedSeat, ...]
    topic: str = 'all'
    difficulty: str = 'medium'


@dataclass(frozen=True)
class SettledSeat:
    user_id: UUID
    callsign: str
    team_id: str
    score: int
    rating_delta: int  # the change this match actually made, after the rating floor
    rating_after: int


@dataclass(frozen=True)
class SettledBattle:
    """Stored outcome. `created` is False when an earlier settlement of this match already committed."""

    created: bool
    format: str | None
    winner_team_id: str | None
    seats: tuple[SettledSeat, ...]
