from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import JobOfferScan, User
from app.schemas.job_offer import JobOfferAnalyzeRequest, JobOfferScanResult, JobOfferScanSummary
from app.services.job_offer_analyzer import VERIFICATION_STEPS, analyze_job_offer, redact_sensitive_values

router = APIRouter(prefix="/api/job-offers", tags=["job-offers"])


def _result_from_scan(scan: JobOfferScan) -> dict:
    findings = scan.findings or []
    return {
        "scan_id": scan.id,
        "company_name": scan.company_name,
        "job_role": scan.job_role,
        "risk_level": scan.risk_level,
        "risk_score": int(round(scan.risk_score)),
        "created_at": scan.created_at,
        "indicators": findings,
        "evidence": [
            {"category": finding["category"], "text": evidence}
            for finding in findings
            for evidence in finding.get("evidence", [])
        ],
        "summary": scan.explanation,
        "recommendations": scan.recommendations or [],
        "verification_steps": VERIFICATION_STEPS.copy(),
    }


@router.post("/analyze", response_model=JobOfferScanResult, status_code=status.HTTP_201_CREATED)
def analyze_offer(
    payload: JobOfferAnalyzeRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    analysis_content = payload.content
    context = [
        ("Company", payload.company_name),
        ("Recruiter", payload.recruiter_name),
        ("Recruiter email", str(payload.recruiter_email) if payload.recruiter_email else None),
        ("Company website", payload.company_website),
        ("Job role", payload.job_role),
    ]
    supplied_context = [f"{label}: {value}" for label, value in context if value]
    if supplied_context:
        analysis_content = f"{analysis_content}\n" + "\n".join(supplied_context)

    analysis = analyze_job_offer(
        analysis_content,
        company_name=payload.company_name,
        recruiter_name=payload.recruiter_name,
        recruiter_email=str(payload.recruiter_email) if payload.recruiter_email else None,
        company_website=payload.company_website,
        job_role=payload.job_role,
    )
    scan = JobOfferScan(
        user_id=current_user.id,
        input_text=redact_sensitive_values(payload.content),
        company_name=payload.company_name,
        job_role=payload.job_role,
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
            detail="Unable to save this scan right now.",
        ) from None
    return {**_result_from_scan(scan), "evidence": analysis["evidence"]}


@router.get("", response_model=list[JobOfferScanSummary])
def list_job_offer_scans(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[dict]:
    scans = db.scalars(
        select(JobOfferScan)
        .where(JobOfferScan.user_id == current_user.id)
        .order_by(JobOfferScan.created_at.desc())
        .limit(limit)
    ).all()
    return [
        {
            "scan_id": scan.id,
            "company_name": scan.company_name,
            "job_role": scan.job_role,
            "risk_level": scan.risk_level,
            "risk_score": int(round(scan.risk_score)),
            "created_at": scan.created_at,
        }
        for scan in scans
    ]


@router.get("/{scan_id}", response_model=JobOfferScanResult)
def get_job_offer_scan(
    scan_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    scan = db.scalar(
        select(JobOfferScan).where(
            JobOfferScan.id == scan_id,
            JobOfferScan.user_id == current_user.id,
        )
    )
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return _result_from_scan(scan)


@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job_offer_scan(
    scan_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    scan = db.scalar(
        select(JobOfferScan).where(
            JobOfferScan.id == scan_id,
            JobOfferScan.user_id == current_user.id,
        )
    )
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    db.delete(scan)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete this scan right now.",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)