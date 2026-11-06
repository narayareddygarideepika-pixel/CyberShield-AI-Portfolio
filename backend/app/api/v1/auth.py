import time
from collections import defaultdict, deque
from typing import Annotated, DefaultDict

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.auth import create_access_token, get_access_token_user_id, hash_password, verify_password
from app.core.config import settings
from app.db.session import get_db
from app.models import User
from app.schemas.auth import LogoutResponse, TokenResponse, UserLogin, UserProfileUpdate, UserRegistration, UserResponse

router = APIRouter(prefix="/api/auth", tags=["authentication"])
bearer_scheme = HTTPBearer(auto_error=False)
RATE_LIMIT_WINDOWS = {"login": (5, 60), "register": (3, 60)}
rate_limit_history: DefaultDict[str, deque[float]] = defaultdict(deque)


def enforce_rate_limit(request: Request, action: str, identifier: str) -> None:
    if request.client is None:
        return
    limit, window_seconds = RATE_LIMIT_WINDOWS[action]
    now = time.monotonic()
    key = f"{action}:{request.client.host}:{identifier.lower()}"
    attempts = rate_limit_history[key]
    while attempts and now - attempts[0] > window_seconds:
        attempts.popleft()
    if len(attempts) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Please wait a moment and try again.",
        )
    attempts.append(now)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = get_access_token_user_id(credentials.credentials)
    user = db.get(User, user_id) if user_id is not None else None
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(
    request: Request,
    payload: UserRegistration,
    db: Annotated[Session, Depends(get_db)],
) -> User:
    enforce_rate_limit(request, "register", str(payload.email))
    existing_user = db.scalar(select(User.id).where(User.email == str(payload.email)))
    if existing_user is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    user = User(
        name=payload.name,
        email=str(payload.email),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered") from None
    db.refresh(user)
    rate_limit_history[f"register:{request.client.host if request.client is not None else 'unknown'}:{str(payload.email).lower()}"].clear()
    return user


@router.post("/login", response_model=TokenResponse)
def login_user(
    request: Request,
    payload: UserLogin,
    db: Annotated[Session, Depends(get_db)],
) -> TokenResponse:
    enforce_rate_limit(request, "login", str(payload.email))
    user = db.scalar(select(User).where(User.email == str(payload.email)))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    rate_limit_history[f"login:{request.client.host if request.client is not None else 'unknown'}:{str(payload.email).lower()}"].clear()
    return TokenResponse(
        access_token=create_access_token(user.id),
        expires_in=settings.access_token_expire_minutes * 60,
    )


@router.get("/me", response_model=UserResponse)
def get_me(current_user: Annotated[User, Depends(get_current_user)]) -> User:
    return current_user


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UserProfileUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    current_user.name = payload.name
    try:
        db.commit()
        db.refresh(current_user)
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update the profile right now.",
        ) from None
    return current_user


@router.post("/logout", response_model=LogoutResponse)
def logout(
    current_user: Annotated[User, Depends(get_current_user)],
) -> LogoutResponse:
    return LogoutResponse(message="Discard this access token; it expires automatically.")