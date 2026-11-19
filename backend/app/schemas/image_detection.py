from typing import Literal

from pydantic import BaseModel


class ImageDetectionResult(BaseModel):
    filename: str
    prediction: Literal["Real", "AI-generated"]
    prediction_scores: dict[str, float]
    confidence_estimate: float
    detector_id: str
    detector_revision: str
    explanation: str
    limitation: str