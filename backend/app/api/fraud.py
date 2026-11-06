from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import FraudScan, User
from app.schemas.fraud import FraudAnalyzeRequest, FraudScanResult, FraudScanSummary
from app.services.fraud_analyzer import analyze_fraud_message, redact_sensitive_values

router = APIRouter(prefix="/api/fraud", tags=["fraud"])


def _result_from_scan(scan: FraudScan) -> dict:
    indicators = scan.findings or []
    return {
        "scan_id": scan.id,
        "risk_level": scan.risk_level,
        "risk_score": int(round(scan.risk_score)),
        "created_at": scan.created_at,
        "indicators": indicators,
        "evidence": [
            {"category": item["category"], "text": evidence}
            for item in indicators
            for evidence in item.get("evidence", [])
        ],
        "summary": scan.explanation,
        "recommendations": scan.recommendations or [],
        "verification_steps": [
            "Verify the company using its official website and careers page.",
            "Confirm recruiter identity through an independently obtained contact channel.",
            "Do not pay unexpected recruitment fees.",
            "Never share an OTP, UPI PIN, password, CVV, or banking credentials.",
        ],
    }


@router.post("/analyze", response_model=FraudScanResult, status_code=status.HTTP_201_CREATED)
def analyze_fraud(
    payload: FraudAnalyzeRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    context = [
        ("Company", payload.company_name),
        ("Recruiter", payload.recruiter_name),
        ("Recruiter email", str(payload.recruiter_email) if payload.recruiter_email else None),
        ("Job role", payload.job_role),
    ]
    details = [f"{label}: {value}" for label, value in context if value]
    analyzer_input = f"{payload.content}\n" + "\n".join(details) if details else payload.content
    analysis = analyze_fraud_message(
        analyzer_input,
        company_name=payload.company_name,
        recruiter_name=payload.recruiter_name,
        job_role=payload.job_role,
    )
    saved_text = redact_sensitive_values(analyzer_input)
    scan = FraudScan(
        user_id=current_user.id,
        input_text=saved_text,
        risk_level=analysis["risk_level"],
        risk_score=analysis["risk_score"],
        findings=analysis["indicators"],
        explanation=analysis["summary"],
        recommendations=analysis["recommendations"],
    )
    db.add(scan)
    try:
        db.commit()
        db.refresh(scan)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save this fraud analysis right now.",
        ) from None
    return {**_result_from_scan(scan), "evidence": analysis["evidence"]}


@router.get("", response_model=list[FraudScanSummary])
def list_fraud_scans(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[dict]:
    scans = db.scalars(
        select(FraudScan)
        .where(FraudScan.user_id == current_user.id)
        .order_by(FraudScan.created_at.desc())
        .limit(limit)
    ).all()
    return [
        {
            "scan_id": scan.id,
            "risk_level": scan.risk_level,
            "risk_score": int(round(scan.risk_score)),
            "created_at": scan.created_at,
        }
        for scan in scans
    ]


@router.get("/{scan_id}", response_model=FraudScanResult)
def get_fraud_scan(
    scan_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    scan = db.scalar(select(FraudScan).where(FraudScan.id == scan_id, FraudScan.user_id == current_user.id))
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return _result_from_scan(scan)


@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_fraud_scan(
    scan_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    scan = db.scalar(select(FraudScan).where(FraudScan.id == scan_id, FraudScan.user_id == current_user.id))
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    db.delete(scan)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete this fraud analysis right now.",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)