from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import URLScan, User
from app.schemas.phishing import PhishingAnalyzeRequest, PhishingScanResult, PhishingScanSummary
from app.services.phishing_analyzer import VERIFICATION_STEPS, analyze_url

router = APIRouter(prefix="/api/phishing", tags=["phishing"])


def _result_from_scan(scan: URLScan) -> dict:
    analysis = analyze_url(scan.url)
    indicators = scan.findings or []
    categories = {item["category"] for item in indicators}
    structure = analysis["url_structure"]
    structure["userinfo_removed"] = "userinfo" in categories
    return {
        "scan_id": scan.id,
        "url": scan.url,
        "risk_level": scan.risk_level,
        "risk_score": int(round(scan.risk_score)),
        "created_at": scan.created_at,
        "indicators": indicators,
        "evidence": [
            {"category": finding["category"], "text": evidence}
            for finding in indicators
            for evidence in finding.get("evidence", [])
        ],
        "summary": scan.explanation,
        "recommendations": analysis["recommendations"],
        "verification_steps": VERIFICATION_STEPS.copy(),
        "url_structure": structure,
    }


@router.post("/analyze", response_model=PhishingScanResult, status_code=status.HTTP_201_CREATED)
def analyze_phishing_url(
    payload: PhishingAnalyzeRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    try:
        analysis = analyze_url(payload.url)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Enter a valid HTTP or HTTPS URL.") from None

    scan = URLScan(
        user_id=current_user.id,
        url=analysis["url"],
        risk_level=analysis["risk_level"],
        risk_score=analysis["risk_score"],
        findings=analysis["indicators"],
        explanation=analysis["summary"],
    )
    db.add(scan)
    try:
        db.commit()
        db.refresh(scan)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save this URL analysis right now.",
        ) from None
    return {
        "scan_id": scan.id,
        "url": analysis["url"],
        "risk_level": analysis["risk_level"],
        "risk_score": analysis["risk_score"],
        "created_at": scan.created_at,
        "indicators": analysis["indicators"],
        "evidence": analysis["evidence"],
        "summary": analysis["summary"],
        "recommendations": analysis["recommendations"],
        "verification_steps": analysis["verification_steps"],
        "url_structure": analysis["url_structure"],
    }


@router.get("", response_model=list[PhishingScanSummary])
def list_phishing_scans(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[dict]:
    scans = db.scalars(
        select(URLScan)
        .where(URLScan.user_id == current_user.id)
        .order_by(URLScan.created_at.desc())
        .limit(limit)
    ).all()
    return [
        {
            "scan_id": scan.id,
            "url": scan.url,
            "risk_level": scan.risk_level,
            "risk_score": int(round(scan.risk_score)),
            "created_at": scan.created_at,
        }
        for scan in scans
    ]


@router.get("/{scan_id}", response_model=PhishingScanResult)
def get_phishing_scan(
    scan_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    scan = db.scalar(select(URLScan).where(URLScan.id == scan_id, URLScan.user_id == current_user.id))
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return _result_from_scan(scan)


@router.delete("/{scan_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_phishing_scan(
    scan_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    scan = db.scalar(select(URLScan).where(URLScan.id == scan_id, URLScan.user_id == current_user.id))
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