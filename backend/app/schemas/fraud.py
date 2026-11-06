from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.services.fraud_analyzer import MAX_CONTENT_LENGTH


class FraudAnalyzeRequest(BaseModel):
    content: str = Field(min_length=1, max_length=MAX_CONTENT_LENGTH)
    company_name: str | None = Field(default=None, max_length=200)
    recruiter_name: str | None = Field(default=None, max_length=150)
    recruiter_email: EmailStr | None = None
    job_role: str | None = Field(default=None, max_length=200)

    @field_validator("content")
    @classmethod
    def require_non_whitespace_content(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Message cannot be blank")
        return value

    @field_validator("company_name", "recruiter_name", "job_role", mode="before")
    @classmethod
    def normalize_optional_text(cls, value: object) -> object:
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class FraudScanSummary(BaseModel):
    scan_id: int
    risk_level: str
    risk_score: int
    created_at: datetime


class FraudScanResult(FraudScanSummary):
    indicators: list[dict]
    evidence: list[dict]
    summary: str
    recommendations: list[str]
    verification_steps: list[str]