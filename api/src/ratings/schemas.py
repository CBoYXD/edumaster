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
