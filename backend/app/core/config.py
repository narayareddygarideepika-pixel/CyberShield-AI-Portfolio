from functools import lru_cache
from urllib.parse import parse_qs, urlparse

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


PLACEHOLDER_DATABASE_URL = "postgresql+psycopg://USER:PASSWORD@HOST:5432/cybershield_ai"


class Settings(BaseSettings):
    app_name: str = "CyberShield AI"
    app_env: str = Field(default="development", alias="APP_ENV")
    database_url: str = Field(
        default=PLACEHOLDER_DATABASE_URL,
        alias="DATABASE_URL",
    )
    jwt_secret: SecretStr = Field(alias="JWT_SECRET")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    access_token_expire_minutes: int = Field(
        default=30, alias="ACCESS_TOKEN_EXPIRE_MINUTES", ge=5, le=1440
    )
    ai_api_key: str = Field(default="", alias="AI_API_KEY")
    ai_api_base_url: str = Field(default="", alias="AI_API_BASE_URL")
    ai_model: str = Field(default="gpt-4o-mini", alias="AI_MODEL")
    ai_image_detector_model: str = Field(
        default="dima806/ai_vs_real_image_detection", alias="AI_IMAGE_DETECTOR_MODEL"
    )
    ai_image_detector_revision: str = Field(
        default="5d647683672ffd0080441f4e8b4345934c44cc61", alias="AI_IMAGE_DETECTOR_REVISION"
    )
    ai_image_detector_enabled: bool = Field(default=True, alias="AI_IMAGE_DETECTOR_ENABLED")
    cors_origins: str = Field(default="http://localhost:3000,http://127.0.0.1:3000", alias="CORS_ORIGINS")

    @field_validator("app_env", mode="before")
    @classmethod
    def normalize_app_env(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("APP_ENV must be development, staging, or production")
        normalized = value.strip().lower()
        if normalized not in {"development", "staging", "production"}:
            raise ValueError("APP_ENV must be development, staging, or production")
        return normalized

    @field_validator("jwt_secret")
    @classmethod
    def validate_jwt_secret(cls, value: SecretStr) -> SecretStr:
        secret = value.get_secret_value()
        if len(secret.encode("utf-8")) < 32 or any(
            marker in secret.lower() for marker in ("change-me", "replace-", "placeholder", "your-secret")
        ):
            raise ValueError("JWT_SECRET must be a strong, randomly generated secret of at least 32 bytes")
        return value

    @model_validator(mode="after")
    def validate_production_settings(self):
        if self.app_env != "production":
            return self

        jwt_secret = self.jwt_secret.get_secret_value()
        if len(jwt_secret.encode("utf-8")) < 32:
            raise ValueError("JWT_SECRET must be strong in production")

        if not self.database_url or self.database_url == PLACEHOLDER_DATABASE_URL:
            raise ValueError("DATABASE_URL must be explicitly configured in production")

        parsed_database = urlparse(self.database_url)
        if parsed_database.scheme not in {"postgresql", "postgresql+psycopg"}:
            raise ValueError("DATABASE_URL must use a PostgreSQL scheme in production")
        if not parsed_database.hostname:
            raise ValueError("DATABASE_URL must include a valid PostgreSQL host in production")

        query = parse_qs(parsed_database.query, keep_blank_values=True)
        ssl_mode = str(query.get("sslmode", [""])[0]).lower()
        ssl_values = {
            str(query.get("ssl", [""])[0]).lower(),
            str(query.get("sslrequired", [""])[0]).lower(),
        }
        ssl_cert_options = any(key in query for key in ("sslcert", "sslkey", "sslrootcert", "sslcrl", "sslcrlmode"))
        options_value = " ".join(query.get("options", [])).lower()
        explicit_ssl = (
            ssl_mode in {"require", "verify-ca", "verify-full"}
            or ssl_values & {"true", "1", "on", "required", "require"}
            or ssl_cert_options
            or "sslmode=require" in options_value
            or "sslmode=verify-full" in options_value
            or "sslmode=verify-ca" in options_value
        )
        local_host = parsed_database.hostname.lower() in {"localhost", "127.0.0.1", "::1"}
        if not local_host and not explicit_ssl:
            raise ValueError("Production PostgreSQL DATABASE_URL must explicitly enable SSL where supported")

        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        if not origins:
            raise ValueError("CORS_ORIGINS must be explicitly configured in production")
        if "*" in origins:
            raise ValueError("Wildcard CORS origins are not allowed in production when credentials are enabled")
        for origin in origins:
            if "*" in origin:
                raise ValueError("Wildcard CORS origins are not allowed in production")
            parsed_origin = urlparse(origin)
            if parsed_origin.scheme != "https" or not parsed_origin.hostname:
                raise ValueError("CORS_ORIGINS must contain explicit HTTPS origins in production")
            if parsed_origin.username or parsed_origin.password:
                raise ValueError("CORS origins must not include usernames or passwords")
            if parsed_origin.path not in {"", "/"}:
                raise ValueError("CORS origins must not include paths")
            if parsed_origin.query:
                raise ValueError("CORS origins must not include query strings")
            if parsed_origin.fragment:
                raise ValueError("CORS origins must not include fragments")

        return self

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
        populate_by_name=True,
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
