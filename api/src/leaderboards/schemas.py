from src.schemas import WireModel


class OfflineEntry(WireModel):
    uid: str
    callsign: str
    total_score: int
    best_score: int
    games_played: int
    total_correct: int
    total_answered: int
    best_streak: int


class OnlineEntry(WireModel):
    uid: str
    callsign: str
    rating_points: int
    total_online_score: int
    wins: int
    matches_played: int


class OfflineLeaderboard(WireModel):
    entries: list[OfflineEntry]


class OnlineLeaderboard(WireModel):
    entries: list[OnlineEntry]
