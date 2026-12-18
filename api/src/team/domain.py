"""Battle domain: plain data for queued players, seats, rounds, matches and settled results. No I/O."""

from dataclasses import dataclass, field
from enum import StrEnum

from src.team.questions import Question


class Status(StrEnum):
    WAITING = 'waiting'  # roster or readiness incomplete
    PLAYING = 'playing'
    SETTLING = 'settling'  # final result is being written to Postgres
    FAILED = 'failed'  # settlement did not commit; retryable until the failed deadline
    FINISHED = 'finished'  # committed; only Postgres knows it now
    CANCELLED = 'cancelled'  # terminal, no rating change


class Origin(StrEnum):
    QUEUE = 'queue'  # formed by matchmaking; no code, starts once everyone is ready
    FRIEND = 'friend'  # created by a player and joined with the room code


class CancelReason(StrEnum):
    PLAYER_LEFT = 'player_left'
    NOT_READY = 'not_ready'
    EXPIRED = 'expired'
    DISCONNECTED = 'disconnected'
    SETTLE_EXPIRED = 'settle_expired'


@dataclass(frozen=True)
class Profile:
    """A signed-in account as the server knows it. Everything here is read from Postgres, never the client."""

    user_id: str
    callsign: str
    rating_points: int
    tier_key: str
    tier_name: str


@dataclass
class QueueEntry:
    profile: Profile
    format: str
    joined_ms: int
    expires_ms: int
    mode: str = 'sapper'
    topic: str = 'all'
    difficulty: str = 'medium'


@dataclass
class Seat:
    user_id: str
    callsign: str
    team_id: str
    tier_key: str
    tier_name: str
    rating_points: int
    ready: bool = False
    connected: bool = True
    score: int = 0


@dataclass(frozen=True)
class Answer:
    choice_id: str | None  # None: the round timed out for this seat
    correct: bool
    points: int


@dataclass
class Round:
    id: str
    index: int
    question: Question
    choices: tuple[tuple[str, str], ...]  # (opaque choice id, label) in display order
    correct_choice_id: str
    deadline_ms: int
    answers: dict[str, Answer] = field(default_factory=dict)
    hints: dict[str, str] = field(default_factory=dict)  # user ID to privately excluded choice ID
    reveal_until_ms: int | None = None

    @property
    def revealed(self) -> bool:
        return self.reveal_until_ms is not None


@dataclass(frozen=True)
class SeatResult:
    user_id: str
    team_id: str
    score: int
    rating_delta: int
    rating_after: int


@dataclass(frozen=True)
class Result:
    """A committed outcome. `winner_team_id` is None for a draw."""

    winner_team_id: str | None
    team_scores: dict[str, int]
    seats: tuple[SeatResult, ...]


@dataclass
class Match:
    room_code: str
    seed: int
    format: str
    origin: Origin
    host_id: str | None
    status: Status
    seats: list[Seat]
    questions: tuple[Question, ...]
    created_ms: int
    # Waiting-room deadline (`WAITING`) or failed-settlement deadline (`FAILED`).
    deadline_ms: int | None
    round: Round | None = None
    # Bumped on every phase change so a stale timer can tell it is out of date.
    phase_seq: int = 0
    mode: str = 'sapper'
    topic: str = 'all'
    difficulty: str = 'medium'
    cancel_reason: str | None = None
    result: Result | None = None

    def seat_of(self, user_id: str) -> Seat | None:
        return next((seat for seat in self.seats if seat.user_id == user_id), None)

    def team_score(self, team_id: str) -> int:
        return sum(seat.score for seat in self.seats if seat.team_id == team_id)

    def team_size(self, team_id: str) -> int:
        return sum(1 for seat in self.seats if seat.team_id == team_id)
