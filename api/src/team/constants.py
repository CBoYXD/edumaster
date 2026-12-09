ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
ROOM_CODE_LENGTH = 6
MAX_PLAYERS_PER_ROOM = 20
FEED_MAX_LENGTH = 14
MAX_SEED = 1_000_000_000

WORLD_MODES = ('sapper', 'terminal', 'treasure', 'tower', 'bureau', 'alchemist')
DEFAULT_WORLD = 'sapper'

PLAYER_ID_MIN_LENGTH = 4
PLAYER_ID_MAX_LENGTH = 64
UID_MAX_LENGTH = 128
CALLSIGN_MIN_LENGTH = 2
CALLSIGN_MAX_LENGTH = 24
DEFAULT_CALLSIGN = 'Гравець'
DEFAULT_HOST_CALLSIGN = 'Організатор'

MIN_TEAM_COUNT = 2
MAX_TEAM_COUNT = 4
MIN_QUESTION_COUNT = 6
MAX_QUESTION_COUNT = 15
DEFAULT_QUESTION_COUNT = 10
MAX_TOPIC_IDS = 40

MAX_ANSWER_POINTS = 2000
MAX_BONUS_POINTS = 2500
MAX_PROGRESS_DELTA = 50
MAX_ACTION_LABEL_LENGTH = 72
DEFAULT_ACTION_LABEL = 'виконав дію режиму'

# (id, name, color, tailwind background class) — mirrors the frontend's team presets.
TEAM_PRESETS = (
    ('alpha', 'Команда Альфа', '#2563EB', 'bg-blue-600'),
    ('omega', 'Команда Омега', '#DC2626', 'bg-red-600'),
    ('sigma', 'Команда Сігма', '#059669', 'bg-emerald-600'),
    ('delta', 'Команда Дельта', '#D97706', 'bg-amber-600'),
)
