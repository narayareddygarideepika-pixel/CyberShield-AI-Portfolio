from functools import lru_cache
from typing import List

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CyberShield AI"
    app_env: str = "development"
    database_url: str = Field(
        default="postgresql+psycopg://USER:PASSWORD@HOST:5432/cybershield_ai",
        alias="DATABASE_URL",
    )
    jwt_secret: SecretStr = Field(alias="JWT_SECRET")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    access_token_expire_minutes: int = Field(
        default=30, alias="ACCESS_TOKEN_EXPIRE_MINUTES", ge=5, le=1440
    )
    ai_api_key: str = ""
    ai_api_base_url: str = ""
    ai_model: str = "gpt-4o-mini"
    ai_image_detector_model: str = Field(
        default="dima806/ai_vs_real_image_detection", alias="AI_IMAGE_DETECTOR_MODEL"
    )
    ai_image_detector_revision: str = Field(
        default="5d647683672ffd0080441f4e8b4345934c44cc61", alias="AI_IMAGE_DETECTOR_REVISION"
    )
    ai_image_detector_enabled: bool = Field(default=True, alias="AI_IMAGE_DETECTOR_ENABLED")
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    @field_validator("jwt_secret")
    @classmethod
    def validate_jwt_secret(cls, value: SecretStr) -> SecretStr:
        secret = value.get_secret_value()
        if len(secret.encode("utf-8")) < 32 or any(
            marker in secret.lower() for marker in ("change-me", "replace-", "placeholder", "your-secret")
        ):
            raise ValueError("JWT_SECRET must be a strong, randomly generated secret of at least 32 bytes")
        return value

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
