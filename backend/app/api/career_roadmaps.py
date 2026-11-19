from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import CareerRoadmap, User
from app.schemas.career_roadmaps import CareerRoadmapRequest, CareerRoadmapResponse, CareerRoadmapSummary
from app.services.ai_provider import AIProviderUnavailable
from app.services.career_roadmaps import generate_career_roadmap

router = APIRouter(prefix="/api/career-roadmaps", tags=["career-roadmaps"])


def _roadmap_response(roadmap: CareerRoadmap) -> dict:
    return {
        "id": roadmap.id,
        "target_role": roadmap.target_role,
        "created_at": roadmap.created_at,
        **roadmap.content,
    }


@router.get("", response_model=list[CareerRoadmapSummary])
def list_roadmaps(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[CareerRoadmap]:
    return db.scalars(
        select(CareerRoadmap)
        .where(CareerRoadmap.user_id == current_user.id)
        .order_by(CareerRoadmap.created_at.desc())
        .limit(50)
    ).all()


@router.post("", response_model=CareerRoadmapResponse, status_code=status.HTTP_201_CREATED)
async def create_roadmap(
    payload: CareerRoadmapRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    try:
        content = await generate_career_roadmap(payload)
    except AIProviderUnavailable as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from None

    roadmap = CareerRoadmap(user_id=current_user.id, target_role=payload.target_role, content=content)
    db.add(roadmap)
    try:
        db.commit()
        db.refresh(roadmap)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Unable to save this roadmap.") from None
    return _roadmap_response(roadmap)


@router.get("/{roadmap_id}", response_model=CareerRoadmapResponse)
def get_roadmap(
    roadmap_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    roadmap = db.scalar(select(CareerRoadmap).where(CareerRoadmap.id == roadmap_id, CareerRoadmap.user_id == current_user.id))
    if roadmap is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Career roadmap not found.")
    return _roadmap_response(roadmap)


@router.delete("/{roadmap_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_roadmap(
    roadmap_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    roadmap = db.scalar(select(CareerRoadmap).where(CareerRoadmap.id == roadmap_id, CareerRoadmap.user_id == current_user.id))
    if roadmap is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Career roadmap not found.")
    db.delete(roadmap)
    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Unable to delete this roadmap.") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)