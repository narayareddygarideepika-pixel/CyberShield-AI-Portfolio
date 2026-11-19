from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CareerRoadmapRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=160)
    current_skills: str = Field(default="", max_length=2000)
    hours_per_week: int = Field(default=5, ge=1, le=40)

    @field_validator("target_role", "current_skills", mode="before")
    @classmethod
    def trim_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("target_role")
    @classmethod
    def require_role(cls, value: str) -> str:
        if not value:
            raise ValueError("Choose a target job role.")
        return value


class RoadmapStage(BaseModel):
    title: str
    duration: str
    objectives: list[str]
    project: str
    milestones: list[str]


class CareerRoadmapContent(BaseModel):
    role_summary: str
    skills_to_build: list[str]
    stages: list[RoadmapStage]


class CareerRoadmapResponse(CareerRoadmapContent):
    model_config = ConfigDict(from_attributes=True)

    id: int
    target_role: str
    created_at: datetime


class CareerRoadmapSummary(BaseModel):
    id: int
    target_role: str
    created_at: datetime