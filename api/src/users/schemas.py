from typing import Annotated, Any, Literal

from pydantic import BeforeValidator, Field, StringConstraints

from src.database.types import DEFAULT_WORLD
from src.ratings.schemas import OfflineStats, OnlineStats
from src.schemas import WireModel
from src.users.constants import CALLSIGN_MAX_LENGTH, CALLSIGN_MIN_LENGTH, MAX_COUNT

type World = Literal['classic', 'sapper', 'terminal', 'treasure', 'tower', 'bureau', 'alchemist']


def clean_callsign(value: Any) -> Any:
    """Trim and collapse whitespace; non-strings are left for pydantic to reject."""
    return ' '.join(value.split()) if isinstance(value, str) else value


Callsign = Annotated[
    str,
    BeforeValidator(clean_callsign),
    StringConstraints(min_length=CALLSIGN_MIN_LENGTH, max_length=CALLSIGN_MAX_LENGTH),
]


class PlayerAccount(WireModel):
    uid: str
    username: str
    callsign: str
    preferred_world: str = DEFAULT_WORLD
    studied_count: int = 0
    mastered_count: int = 0
    offline: OfflineStats
    online: OnlineStats


class ProfileUpdate(WireModel):
    callsign: Callsign | None = None
    preferred_world: World | None = None
    studied_count: int | None = Field(default=None, ge=0, le=MAX_COUNT)
    mastered_count: int | None = Field(default=None, ge=0, le=MAX_COUNT)
