from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import Alert, RecruiterCheck, User
from app.schemas.recruiter import RecruiterCheckRequest, RecruiterCheckResult, RecruiterCheckSummary
from app.services.recruiter_analyzer import VERIFICATION_STEPS, analyze_recruiter

router = APIRouter(prefix="/api/recruiters", tags=["recruiter-checks"])

RISK_LEVELS = ("low", "medium", "high", "critical")


def _alert_message_for_check(check: RecruiterCheck) -> str:
    return (
        f"Your latest recruiter review for {check.company or check.recruiter_name or 'a recruiter'} "
        f"was flagged as {check.risk_level}. Review the findings before sharing information."
    )


def _recommendations(indicators: list[dict]) -> list[str]:
    categories = {item.get("category") for item in indicators}
    recommendations = [
        "Visit the company's official website manually and check its careers page.",
        "Confirm recruiter identity through contact details obtained independently.",
    ]
    if "email_domain_mismatch" in categories or "company_domain_mismatch" in categories:
        recommendations.append("Ask the organization to confirm which email and website domains it uses.")
    if "payment_request" in categories or "suspicious_payment_method" in categories:
        recommendations.append("Do not pay unexpected recruitment fees or transfer money to an individual account.")
    if "sensitive_information" in categories:
        recommendations.append("Do not share OTPs, UPI PINs, passwords, CVV, or banking credentials.")
    if "informal_channel" in categories:
        recommendations.append("Verify the request outside the exclusive messaging channel before responding.")
    return list(dict.fromkeys(recommendations))


def _result_from_check(check: RecruiterCheck) -> dict:
    findings = check.findings or []
    return {
        "check_id": check.id,
        "recruiter_name": check.recruiter_name,
        "company": check.company,
        "risk_level": check.risk_level,
        "risk_score": int(round(check.risk_score)),
        "created_at": check.created_at,
        "indicators": findings,
        "evidence": [
            {"category": item["category"], "text": quote}
            for item in findings
            for quote in item.get("evidence", [])
        ],
        "summary": check.explanation,
        "recommendations": _recommendations(findings),
        "verification_steps": VERIFICATION_STEPS.copy(),
    }


@router.post("/check", response_model=RecruiterCheckResult, status_code=status.HTTP_201_CREATED)
def check_recruiter(
    payload: RecruiterCheckRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    analysis = analyze_recruiter(
        recruiter_name=payload.recruiter_name,
        email=str(payload.email) if payload.email else None,
        phone=payload.phone,
        company=payload.company,
        website=payload.website,
        message=payload.message,
    )
    check = RecruiterCheck(
        user_id=current_user.id,
        recruiter_name=payload.recruiter_name,
        email=str(payload.email) if payload.email else None,
        phone=payload.phone,
        company=payload.company,
        website=payload.website,
        risk_level=analysis["risk_level"],
        risk_score=analysis["risk_score"],
        findings=analysis["indicators"],
        explanation=analysis["summary"],
    )
    db.add(check)
    try:
        db.commit()
        db.refresh(check)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save this recruiter check right now.",
        ) from None

    if check.risk_level in {"high", "critical"}:
        alert_message = _alert_message_for_check(check)
        existing_alert = db.scalar(
            select(Alert.id)
            .where(
                Alert.user_id == current_user.id,
                Alert.alert_type == "recruiter_check",
                Alert.title == "High-risk recruiter review",
                Alert.message == alert_message,
            )
            .limit(1)
        )
        if existing_alert is not None:
            return {**_result_from_check(check), "evidence": analysis["evidence"]}

        alert = Alert(
            user_id=current_user.id,
            alert_type="recruiter_check",
            title="High-risk recruiter review",
            message=alert_message,
            risk_level=check.risk_level,
        )
        db.add(alert)
        try:
            db.commit()
        except SQLAlchemyError:
            db.rollback()

    return {**_result_from_check(check), "evidence": analysis["evidence"]}


@router.get("", response_model=list[RecruiterCheckSummary])
def list_recruiter_checks(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    risk_level: Annotated[str | None, Query(description="Optional risk-level filter.")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[dict]:
    stmt = select(RecruiterCheck).where(RecruiterCheck.user_id == current_user.id)
    if risk_level is not None:
        normalized = risk_level.lower()
        if normalized not in RISK_LEVELS:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid risk level")
        stmt = stmt.where(func.lower(RecruiterCheck.risk_level) == normalized)
    checks = db.scalars(stmt.order_by(RecruiterCheck.created_at.desc()).limit(limit)).all()
    return [
        {
            "check_id": check.id,
            "recruiter_name": check.recruiter_name,
            "company": check.company,
            "risk_level": check.risk_level,
            "risk_score": int(round(check.risk_score)),
            "created_at": check.created_at,
        }
        for check in checks
    ]


@router.get("/analytics")
def recruiter_analytics(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    checks = db.scalars(
        select(RecruiterCheck)
        .where(RecruiterCheck.user_id == current_user.id)
        .order_by(RecruiterCheck.created_at.desc())
    ).all()

    risk_distribution = {level: 0 for level in RISK_LEVELS}
    for check in checks:
        if check.risk_level in risk_distribution:
            risk_distribution[check.risk_level] += 1

    recent_high_risk_checks = [
        {
            "check_id": check.id,
            "recruiter_name": check.recruiter_name,
            "company": check.company,
            "risk_level": check.risk_level,
            "risk_score": int(round(check.risk_score)),
            "created_at": check.created_at,
            "summary": check.explanation,
        }
        for check in checks
        if check.risk_level in {"high", "critical"}
    ][:5]

    return {
        "total_checks": len(checks),
        "risk_distribution": risk_distribution,
        "low_risk_count": risk_distribution["low"],
        "medium_risk_count": risk_distribution["medium"],
        "high_risk_count": risk_distribution["high"],
        "critical_risk_count": risk_distribution["critical"],
        "recent_high_risk_checks": recent_high_risk_checks,
    }


@router.get("/{check_id}", response_model=RecruiterCheckResult)
def get_recruiter_check(
    check_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    check = db.scalar(select(RecruiterCheck).where(RecruiterCheck.id == check_id, RecruiterCheck.user_id == current_user.id))
    if check is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Check not found")
    return _result_from_check(check)


@router.delete("/{check_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recruiter_check(
    check_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    check = db.scalar(select(RecruiterCheck).where(RecruiterCheck.id == check_id, RecruiterCheck.user_id == current_user.id))
    if check is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Check not found")
    db.delete(check)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete this recruiter check right now.",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)