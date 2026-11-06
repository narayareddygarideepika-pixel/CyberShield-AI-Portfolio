from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import Alert, User
from app.schemas.notifications import AlertListResponse, AlertReadUpdate, AlertResponse

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


@router.get("", response_model=AlertListResponse)
def list_alerts(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    unread_only: bool = False,
    limit: Annotated[int, Query(ge=1, le=100)] = 100,
) -> dict:
    user_id = current_user.id
    unread_count = db.scalar(
        select(func.count()).select_from(Alert).where(Alert.user_id == user_id, Alert.is_read.is_(False))
    ) or 0
    stmt = select(Alert).where(Alert.user_id == user_id)
    if unread_only:
        stmt = stmt.where(Alert.is_read.is_(False))
    alerts = db.scalars(stmt.order_by(Alert.created_at.desc()).limit(limit)).all()
    return {"alerts": alerts, "unread_count": unread_count}


@router.patch("/{alert_id}/read", response_model=AlertResponse)
def update_alert_read_state(
    alert_id: int,
    payload: AlertReadUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Alert:
    alert = db.scalar(select(Alert).where(Alert.id == alert_id, Alert.user_id == current_user.id))
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    alert.is_read = payload.is_read
    try:
        db.commit()
        db.refresh(alert)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update this alert right now.",
        ) from None
    return alert