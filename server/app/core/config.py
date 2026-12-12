from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings, overridable through environment variables or a .env file."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Inventory & Purchase Management API"
    database_url: str = "sqlite:///./inventory.db"
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    debug: bool = False

    # Sign-in sessions (httpOnly cookie). Set COOKIE_SECURE=true when served over HTTPS.
    session_cookie_name: str = "sk_session"
    session_days: int = 7
    cookie_secure: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
