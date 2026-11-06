from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class ResumeDraftCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    email: EmailStr
    phone: str = Field(default="", max_length=50)
    location: str = Field(default="", max_length=120)
    summary: str = Field(default="", max_length=3000)
    skills: str = Field(default="", max_length=3000)
    experience: str = Field(default="", max_length=10000)
    education: str = Field(default="", max_length=5000)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Name is required")
        return normalized


class ResumeDraftSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    created_at: datetime


class ResumeDraftDetail(ResumeDraftSummary):
    content: ResumeDraftCreate