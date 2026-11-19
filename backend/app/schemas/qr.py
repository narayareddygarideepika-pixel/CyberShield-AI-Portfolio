from pydantic import BaseModel


class QRURLAnalysis(BaseModel):
    url: str
    risk_level: str
    risk_score: int
    indicators: list[dict]
    summary: str


class QRDecodedContent(BaseModel):
    content: str
    content_type: str
    urls: list[QRURLAnalysis]
    warnings: list[str]


class QRAnalysisResult(BaseModel):
    filename: str
    image_type: str
    image_width: int
    image_height: int
    codes: list[QRDecodedContent]
    message: str