"""Application configuration loaded from environment variables or backend/.env."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Typed runtime settings for ReadAssist API."""

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE) if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Dyslexia Helper API"
    app_version: str = "0.1.0"
    cors_origins: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ]

    azure_speech_key: str = ""
    azure_speech_region: str = ""

    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    tts_monthly_char_limit: int = 450_000
    tts_daily_user_char_limit: int = 20_000
    tts_cache_size: int = 300

    auth_secret: str = "readassist-dev-secret-change-in-env"
    database_path: str = str(BACKEND_DIR / "data" / "readassist.db")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        """Support comma-separated CORS_ORIGINS strings in .env."""
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        return ["http://localhost:5173"]

    @property
    def azure_configured(self) -> bool:
        """Whether Azure Speech credentials are configured."""
        return bool(self.azure_speech_key.strip() and self.azure_speech_region.strip())

    @property
    def ai_cloud_configured(self) -> bool:
        """Whether an external LLM API key is configured."""
        return bool(self.openai_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
