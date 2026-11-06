from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import (
    Alert,
    FraudScan,
    JobOfferScan,
    PrivacyCheck,
    RecruiterCheck,
    URLScan,
    User,
)

router = APIRouter(prefix="/api", tags=["dashboard"])

SCAN_MODELS = (
    ("job_offer", JobOfferScan),
    ("phishing", URLScan),
    ("fraud", FraudScan),
    ("recruiter", RecruiterCheck),
    ("privacy", PrivacyCheck),
)
SCORED_SCAN_MODELS = (JobOfferScan, URLScan, FraudScan, RecruiterCheck)
RISK_LEVELS = ("low", "medium", "high", "critical")


@router.get("/dashboard")
def get_dashboard(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    user_id = current_user.id
    total_job_offers = db.scalar(
        select(func.count()).select_from(JobOfferScan).where(JobOfferScan.user_id == user_id)
    ) or 0
    suspicious_offers = db.scalar(
        select(func.count())
        .select_from(JobOfferScan)
        .where(
            JobOfferScan.user_id == user_id,
            func.lower(JobOfferScan.risk_level).in_(("medium", "high", "critical")),
        )
    ) or 0
    high_risk_offers = db.scalar(
        select(func.count())
        .select_from(JobOfferScan)
        .where(JobOfferScan.user_id == user_id, func.lower(JobOfferScan.risk_level) == "high")
    ) or 0
    critical_risk_offers = db.scalar(
        select(func.count())
        .select_from(JobOfferScan)
        .where(JobOfferScan.user_id == user_id, func.lower(JobOfferScan.risk_level) == "critical")
    ) or 0

    risk_distribution = dict.fromkeys(RISK_LEVELS, 0)
    recent_scans = []
    total_scans = 0
    for scan_type, model in SCAN_MODELS:
        totals = db.execute(
            select(func.lower(model.risk_level), func.count())
            .where(model.user_id == user_id)
            .group_by(func.lower(model.risk_level))
        )
        for risk_level, count in totals:
            total_scans += count
            if risk_level in risk_distribution:
                risk_distribution[risk_level] += count

        rows = db.execute(
            select(model.risk_level, model.created_at)
            .where(model.user_id == user_id)
            .order_by(model.created_at.desc())
            .limit(10)
        )
        recent_scans.extend(
            {
                "scan_type": scan_type,
                "risk_level": risk_level,
                "created_at": created_at,
            }
            for risk_level, created_at in rows
        )

    recent_scans.sort(key=lambda scan: scan["created_at"], reverse=True)
    recent_alerts = (
        db.scalars(
            select(Alert)
            .where(Alert.user_id == user_id)
            .order_by(Alert.created_at.desc())
            .limit(5)
        ).all()
        if (current_user.preferences or {}).get("show_dashboard_alerts", True)
        else []
    )

    risk_score_sum = 0.0
    scored_scan_count = 0
    for model in SCORED_SCAN_MODELS:
        average, count = db.execute(
            select(func.avg(model.risk_score), func.count())
            .where(model.user_id == user_id)
        ).one()
        if count:
            risk_score_sum += float(average) * count
            scored_scan_count += count
    protection_score = (
        round(100 - min(max(risk_score_sum / scored_scan_count, 0), 100))
        if scored_scan_count
        else None
    )

    has_high_risk = any(risk_distribution[level] for level in ("high", "critical"))
    protection_status = "ready" if total_scans == 0 else "needs_attention" if has_high_risk else "protected"

    return {
        "protection_score": protection_score,
        "protection_status": protection_status,
        "total_job_offers": total_job_offers,
        "suspicious_offers": suspicious_offers,
        "high_risk_offers": high_risk_offers,
        "critical_risk_offers": critical_risk_offers,
        "total_scans": total_scans,
        "risk_distribution": risk_distribution,
        "recent_alerts": [
            {
                "id": alert.id,
                "alert_type": alert.alert_type,
                "title": alert.title,
                "message": alert.message,
                "risk_level": alert.risk_level,
                "is_read": alert.is_read,
                "created_at": alert.created_at,
            }
            for alert in recent_alerts
        ],
        "recent_scans": recent_scans[:10],
        "security_insights": [],
    }