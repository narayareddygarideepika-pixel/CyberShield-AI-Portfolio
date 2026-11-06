from datetime import datetime
from urllib.parse import urlsplit

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.services.phishing_analyzer import InvalidURL, sanitize_url

MAX_MESSAGE_LENGTH = 10_000


class RecruiterCheckRequest(BaseModel):
    recruiter_name: str | None = Field(default=None, max_length=200)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=50)
    company: str | None = Field(default=None, max_length=200)
    website: str | None = Field(default=None, max_length=2048)
    message: str | None = Field(default=None, max_length=MAX_MESSAGE_LENGTH)

    @field_validator("recruiter_name", "phone", "company", "message", mode="before")
    @classmethod
    def normalize_optional_text(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @field_validator("website", mode="before")
    @classmethod
    def validate_website(cls, value: object) -> object:
        if not isinstance(value, str) or not value.strip():
            return None if value == "" else value
        try:
            return sanitize_url(value)
        except InvalidURL as error:
            raise ValueError("Enter a valid HTTP or HTTPS company website") from None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value

    @model_validator(mode="after")
    def require_some_information(self):
        if not any((self.recruiter_name, self.email, self.phone, self.company, self.website, self.message)):
            raise ValueError("Provide at least one recruiter, company, website, or message detail")
        return self


class RecruiterCheckSummary(BaseModel):
    check_id: int
    recruiter_name: str | None
    company: str | None
    risk_level: str
    risk_score: int
    created_at: datetime


class RecruiterCheckResult(RecruiterCheckSummary):
    indicators: list[dict]
    evidence: list[dict]
    summary: str
    recommendations: list[str]
    verification_steps: list[str]