from datetime import timezone
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import Alert, FraudScan, JobOfferScan, PrivacyCheck, RecruiterCheck, ResumeDraft, URLScan, User

router = APIRouter(prefix="/api", tags=["activity"])

ACTIVITY_SOURCES = (
    ("job_offer", "Job offer review", JobOfferScan, "/job-offer-scanner/history/{}"),
    ("phishing", "Phishing link check", URLScan, "/phishing-scanner/history/{}"),
    ("fraud", "Fraud message review", FraudScan, "/fraud-detector/history/{}"),
    ("recruiter", "Recruiter security check", RecruiterCheck, "/recruiter-checker/history/{}"),
    ("privacy", "Privacy check", PrivacyCheck, "/privacy-checker"),
)


def _timestamp(value):
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value


@router.get("/activity")
def list_activity(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[dict]:
    entries = []
    for activity_type, title, model, href_template in ACTIVITY_SOURCES:
        rows = db.execute(
            select(model.id, model.risk_level, model.created_at)
            .where(model.user_id == current_user.id)
            .order_by(model.created_at.desc())
            .limit(limit)
        )
        entries.extend(
            {
                "id": f"{activity_type}:{row.id}",
                "activity_type": activity_type,
                "title": title,
                "summary": f"Risk level: {row.risk_level}",
                "risk_level": row.risk_level,
                "created_at": row.created_at,
                "href": href_template.format(row.id) if "{}" in href_template else href_template,
            }
            for row in rows
        )

        resume_drafts = db.scalars(
            select(ResumeDraft)
            .where(ResumeDraft.user_id == current_user.id)
            .order_by(ResumeDraft.created_at.desc())
            .limit(limit)
        ).all()
        entries.extend(
            {
                "id": f"resume_draft:{draft.id}",
                "activity_type": "resume_draft",
                "title": "Resume draft saved",
                "summary": draft.title,
                "risk_level": "low",
                "created_at": draft.created_at,
                "href": "/resume-builder/history",
            }
            for draft in resume_drafts
        )

    alerts = db.scalars(
        select(Alert)
        .where(Alert.user_id == current_user.id)
        .order_by(Alert.created_at.desc())
        .limit(limit)
    ).all()
    entries.extend(
        {
            "id": f"alert:{alert.id}",
            "activity_type": "alert",
            "title": alert.title,
            "summary": alert.message,
            "risk_level": alert.risk_level,
            "created_at": alert.created_at,
            "href": "/alerts",
        }
        for alert in alerts
    )
    entries.sort(key=lambda item: _timestamp(item["created_at"]), reverse=True)
    return entries[:limit]