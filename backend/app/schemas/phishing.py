from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.phishing_analyzer import MAX_URL_LENGTH, InvalidURL, validate_url


class PhishingAnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    url: str = Field(min_length=1, max_length=MAX_URL_LENGTH)

    @field_validator("url")
    @classmethod
    def validate_and_normalize_url(cls, value: str) -> str:
        try:
            return validate_url(value)
        except InvalidURL as error:
            raise ValueError(str(error)) from None


class PhishingScanSummary(BaseModel):
    scan_id: int
    url: str
    risk_level: str
    risk_score: int
    created_at: datetime


class PhishingScanResult(PhishingScanSummary):
    indicators: list[dict]
    evidence: list[dict]
    summary: str
    recommendations: list[str]
    verification_steps: list[str]
    url_structure: dict