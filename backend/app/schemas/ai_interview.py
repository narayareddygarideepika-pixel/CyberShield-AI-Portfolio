from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class AIInterviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: Literal["question", "feedback"]
    job_role: str = Field(min_length=1, max_length=120)
    question: str | None = Field(default=None, max_length=500)
    answer: str | None = Field(default=None, max_length=8000)

    @field_validator("job_role", "question", "answer", mode="before")
    @classmethod
    def trim_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @model_validator(mode="after")
    def validate_action_inputs(self):
        if not self.job_role.strip():
            raise ValueError("Enter a target job role.")
        if self.action == "feedback" and (not self.question or not self.question.strip() or not self.answer or not self.answer.strip()):
            raise ValueError("A question and answer are required for feedback.")
        return self


class AIInterviewResponse(BaseModel):
    action: Literal["question", "feedback"]
    job_role: str
    question: str | None = None
    focus: str | None = None
    overall_assessment: str | None = None
    strengths: list[str] = Field(default_factory=list)
    improvements: list[str] = Field(default_factory=list)
    example_outline: list[str] = Field(default_factory=list)