from datetime import datetime
from urllib.parse import urlparse

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.services.job_offer_analyzer import MAX_CONTENT_LENGTH


class JobOfferAnalyzeRequest(BaseModel):
    content: str = Field(min_length=1, max_length=MAX_CONTENT_LENGTH)
    company_name: str | None = Field(default=None, max_length=200)
    recruiter_name: str | None = Field(default=None, max_length=150)
    recruiter_email: EmailStr | None = None
    company_website: str | None = Field(default=None, max_length=2048)
    job_role: str | None = Field(default=None, max_length=200)

    @field_validator("content")
    @classmethod
    def require_non_whitespace_content(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Offer text cannot be blank")
        return value

    @field_validator("company_name", "recruiter_name", "company_website", "job_role", mode="before")
    @classmethod
    def normalize_optional_text(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @field_validator("company_website")
    @classmethod
    def validate_company_website(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parsed = urlparse(value if "://" in value else f"https://{value}")
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            raise ValueError("Enter a valid HTTP or HTTPS website")
        return parsed.geturl()


class JobOfferScanSummary(BaseModel):
    scan_id: int
    company_name: str | None
    job_role: str | None
    risk_level: str
    risk_score: int
    created_at: datetime


class JobOfferScanResult(JobOfferScanSummary):
    indicators: list[dict]
    evidence: list[dict]
    summary: str
    recommendations: list[str]
    verification_steps: list[str]