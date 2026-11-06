from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import ResumeDraft, User
from app.schemas.resume_drafts import ResumeDraftCreate, ResumeDraftDetail, ResumeDraftSummary

router = APIRouter(prefix="/api/resume-drafts", tags=["resume-drafts"])


@router.get("", response_model=list[ResumeDraftSummary])
def list_resume_drafts(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[ResumeDraft]:
    return db.scalars(
        select(ResumeDraft)
        .where(ResumeDraft.user_id == current_user.id)
        .order_by(ResumeDraft.created_at.desc())
        .limit(limit)
    ).all()


@router.post("", response_model=ResumeDraftDetail, status_code=status.HTTP_201_CREATED)
def create_resume_draft(
    payload: ResumeDraftCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ResumeDraft:
    draft = ResumeDraft(
        user_id=current_user.id,
        title=payload.name,
        content=payload.model_dump(mode="json"),
    )
    db.add(draft)
    try:
        db.commit()
        db.refresh(draft)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save this resume draft right now.",
        ) from None
    return draft


@router.get("/{draft_id}", response_model=ResumeDraftDetail)
def get_resume_draft(
    draft_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ResumeDraft:
    draft = db.scalar(select(ResumeDraft).where(ResumeDraft.id == draft_id, ResumeDraft.user_id == current_user.id))
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume draft not found")
    return draft


@router.delete("/{draft_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume_draft(
    draft_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    draft = db.scalar(select(ResumeDraft).where(ResumeDraft.id == draft_id, ResumeDraft.user_id == current_user.id))
    if draft is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume draft not found")
    db.delete(draft)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete this resume draft right now.",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)