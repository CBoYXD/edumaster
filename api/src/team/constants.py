"""Battle rules and limits. Question answers and the scoring policy exist only on the server."""

ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
ROOM_CODE_LENGTH = 6
MAX_SEED = 1_000_000_000

# Formats: total seats. Each format has two teams with an equal number of seats.
FORMAT_DUEL = 'duel'
FORMAT_TEAM = 'team2v2'
FORMAT_SEATS: dict[str, int] = {FORMAT_DUEL: 2, FORMAT_TEAM: 4}
WORLD_MODES: tuple[str, ...] = (
    'classic',
    'sapper',
    'terminal',
    'treasure',
    'tower',
    'bureau',
    'alchemist',
)
DEFAULT_MODE = 'sapper'

DUEL_TOPICS: tuple[str, ...] = (
    'all',
    'math',
    'physics',
    'algebra',
    'geometry',
    'mechanics',
    'thermo_electro',
)
DEFAULT_TOPIC = 'all'

DIFFICULTIES: tuple[str, ...] = ('easy', 'medium', 'hard')
DEFAULT_DIFFICULTY = 'medium'
ROUND_MS_BY_DIFFICULTY: dict[str, int] = {
    'easy': 20_000,
    'medium': 15_000,
    'hard': 10_000,
}
TEAM_IDS = ('alpha', 'omega')
# (id, name, color, tailwind background class). Only the first two teams are used by battles.
TEAM_PRESETS = (
    ('alpha', 'Команда Альфа', '#2563EB', 'bg-blue-600'),
    ('omega', 'Команда Омега', '#DC2626', 'bg-red-600'),
)

ROUNDS = 8
ROUND_MS = 15_000
REVEAL_MS = 3_000
BASE_POINTS = 100
SPEED_BONUS_MAX = 50

# Lifetimes. Every waiting, queued, reconnecting and failed state has one of these deadlines.
QUEUE_TTL_MS = 300_000
MATCH_READY_TTL_MS = 60_000
FRIEND_ROOM_TTL_MS = 600_000
RECONNECT_GRACE_MS = 20_000
FAILED_TTL_MS = 120_000
# A settlement that does not answer in time is a failed, retryable state: the write is idempotent.
SETTLE_TIMEOUT_MS = 10_000

# Hard bounds on in-memory state.
MAX_QUEUE_LENGTH = 200
MAX_ROOMS = 500
MAX_CLIENT_MESSAGE_BYTES = 2048
CHOICE_ID_BYTES = 6
ROUND_ID_BYTES = 9

# Rating tiers: the lowest threshold a rating reaches. Derived on the server from the stored rating.
RATING_TIERS: tuple[tuple[int, str, str], ...] = (
    (0, 'novice', 'Новачок'),
    (1000, 'scholar', 'Знавець'),
    (1100, 'expert', 'Експерт'),
    (1250, 'master', 'Майстер'),
)
