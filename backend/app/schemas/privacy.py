from pydantic import BaseModel


class PrivacyFinding(BaseModel):
    category: str
    label: str
    excerpt: str
    match_start: int
    match_end: int


class PrivacyAnalysisResult(BaseModel):
    filename: str
    file_type: str
    page_count: int
    characters_scanned: int
    findings: list[PrivacyFinding]
    suggestions: list[str]