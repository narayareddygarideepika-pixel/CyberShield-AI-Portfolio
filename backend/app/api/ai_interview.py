from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.v1.auth import get_current_user
from app.models import User
from app.schemas.ai_interview import AIInterviewRequest, AIInterviewResponse
from app.services.ai_interview import AIProviderUnavailable, generate_interview_content

router = APIRouter(prefix="/api/ai/interview-coach", tags=["ai-interview-coach"])


@router.post("", response_model=AIInterviewResponse)
async def coach_interview(
    payload: AIInterviewRequest,
    current_user: Annotated[User, Depends(get_current_user)],
) -> dict:
    del current_user
    try:
        return await generate_interview_content(payload)
    except AIProviderUnavailable as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from None