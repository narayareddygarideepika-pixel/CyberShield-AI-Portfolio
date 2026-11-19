from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


from app.models.entities import (  # noqa: E402
    AIConversation,
    AIMessage,
    Alert,
    CareerRoadmap,
    FraudScan,
    JobOfferScan,
    PrivacyCheck,
    RecruiterCheck,
    ResumeDraft,
    SecurityReport,
    StoredFile,
    URLScan,
    User,
)

__all__ = [
    "AIConversation",
    "AIMessage",
    "Alert",
    "Base",
    "CareerRoadmap",
    "FraudScan",
    "JobOfferScan",
    "PrivacyCheck",
    "RecruiterCheck",
    "ResumeDraft",
    "SecurityReport",
    "StoredFile",
    "URLScan",
    "User",
]
