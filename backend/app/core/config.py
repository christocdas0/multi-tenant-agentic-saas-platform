"""Application configuration using pydantic-settings."""

from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # App
    APP_ENV: str = "development"
    SECRET_KEY: str = "CHANGE_ME_IN_PRODUCTION"
    DEBUG: bool = True

    # JWT
    # Keep access tokens short-lived and refresh tokens longer-lived.
    # Never store sensitive data in JWT payloads.
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # MongoDB (Motor async driver + Beanie ODM)
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB: str = "agentic_saas_platform"

    # PostgreSQL (SQLAlchemy async + asyncpg)
    POSTGRES_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/agentic_saas_platform"

    # Redis (Celery broker + result backend)
    REDIS_URL: str = "redis://localhost:6379/0"

    # CORS
    ALLOWED_ORIGINS: List[str] = ["http://localhost:5173", "http://localhost:3000"]

    # AI providers
    LLM_PROVIDER: str = "ollama"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "llama3.2:latest"
    AI_FEATURE_ENABLED: bool = True
    AI_ALLOWED_ROLES: List[str] = ["platform_admin"]

    # OpenAI (for future provider support)
    OPENAI_API_KEY: str = ""

    # Celery
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/1"


# Use lru_cache so Settings is instantiated only once (singleton pattern)
@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
