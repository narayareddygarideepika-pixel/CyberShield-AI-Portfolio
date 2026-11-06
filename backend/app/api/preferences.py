from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.db.session import get_db
from app.models import User
from app.schemas.preferences import UserPreferences, UserPreferencesUpdate

router = APIRouter(prefix="/api/settings/preferences", tags=["account-settings"])
DEFAULT_PREFERENCES = UserPreferences().model_dump()


def _preferences_for_user(user: User) -> dict:
    return UserPreferences.model_validate({**DEFAULT_PREFERENCES, **(user.preferences or {})}).model_dump()


@router.get("", response_model=UserPreferences)
def get_preferences(current_user: Annotated[User, Depends(get_current_user)]) -> dict:
    return _preferences_for_user(current_user)


@router.put("", response_model=UserPreferences)
def update_preferences(
    payload: UserPreferencesUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    updated = {**_preferences_for_user(current_user), **payload.model_dump(exclude_unset=True)}
    validated = UserPreferences.model_validate(updated).model_dump()
    current_user.preferences = validated
    try:
        db.commit()
        db.refresh(current_user)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save preferences right now.",
        ) from None
    return _preferences_for_user(current_user)