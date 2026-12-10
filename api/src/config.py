from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra='ignore')

    environment: str = 'local'
    api_port: int = 4100
    # Comma-separated browser origins allowed to open the battle WebSocket. Empty = same origin only.
    allowed_origins: str = ''
    # SQLAlchemy URL; the driver must be psycopg 3 (`postgresql+psycopg://`).
    database_url: str = 'postgresql+psycopg://edumaster:edumaster@127.0.0.1:5432/edumaster'
    # Session cookie lifetime in days.
    session_ttl_days: int = 30
    # Mark the session cookie Secure (set true behind HTTPS).
    cookie_secure: bool = False

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip('/') for o in self.allowed_origins.split(',') if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
