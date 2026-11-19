from typing import Annotated
from urllib.parse import unquote

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status

from app.api.v1.auth import get_current_user
from app.models import User
from app.schemas.privacy import PrivacyAnalysisResult
from app.services.privacy_analyzer import InvalidResumeFile, analyze_resume_privacy

router = APIRouter(prefix="/api/privacy-checks", tags=["privacy-checks"])
MAX_FILE_SIZE = 5 * 1024 * 1024


@router.post("/analyze", response_model=PrivacyAnalysisResult)
async def analyze_resume(
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    x_file_name: Annotated[str | None, Header()] = None,
) -> dict:
    del current_user
    filename = unquote(x_file_name or "").replace("\\", "/").split("/")[-1].strip()
    if not filename or len(filename) > 255 or any(ord(character) < 32 for character in filename):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Choose a valid resume file.")

    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_FILE_SIZE:
                raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Files must be 5 MB or smaller.")
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid content length.") from None

    chunks = []
    size_bytes = 0
    async for chunk in request.stream():
        size_bytes += len(chunk)
        if size_bytes > MAX_FILE_SIZE:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Files must be 5 MB or smaller.")
        chunks.append(chunk)
    if not size_bytes:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="The selected resume is empty.")

    try:
        return analyze_resume_privacy(filename, b"".join(chunks))
    except InvalidResumeFile as error:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(error)) from None