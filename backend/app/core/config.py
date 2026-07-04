from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Конфигурация приложения. Значения берутся из переменных окружения / .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "Arkand · Проектная компания"
    API_PREFIX: str = "/api"

    # По умолчанию — локальный SQLite, чтобы проект запускался без Postgres.
    # На Railway DATABASE_URL приходит из плагина Postgres.
    DATABASE_URL: str = "sqlite+aiosqlite:///./arkand.db"

    JWT_SECRET: str = "arkand-proektnaya-dev-secret-change-me"
    JWT_ALG: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # неделя

    CORS_ORIGINS: str = "*"
    UPLOAD_DIR: str = "./uploads"
    SEED_ON_STARTUP: bool = True

    @property
    def async_database_url(self) -> str:
        """Приводит URL к async-драйверу (asyncpg для Postgres, aiosqlite для SQLite)."""
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        if url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
        if url.startswith("sqlite://") and "+aiosqlite" not in url:
            url = url.replace("sqlite://", "sqlite+aiosqlite://", 1)
        return url

    @property
    def cors_list(self) -> list[str]:
        raw = self.CORS_ORIGINS.strip()
        if raw == "*" or not raw:
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
