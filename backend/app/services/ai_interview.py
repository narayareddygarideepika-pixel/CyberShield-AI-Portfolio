import json

from app.schemas.ai_interview import AIInterviewRequest
from app.services.ai_provider import AIProviderUnavailable, request_json

MAX_LIST_ITEMS = 5
MAX_RESPONSE_LENGTH = 2000


def _validate_text(value: object, field: str) -> str:
    if not isinstance(value, str) or not value.strip() or len(value) > MAX_RESPONSE_LENGTH:
        raise AIProviderUnavailable(f"The AI provider returned an invalid {field}.")
    return value.strip()


def _validate_list(value: object, field: str) -> list[str]:
    if not isinstance(value, list) or not value or len(value) > MAX_LIST_ITEMS:
        raise AIProviderUnavailable(f"The AI provider returned invalid {field}.")
    return [_validate_text(item, field) for item in value]


async def generate_interview_content(payload: AIInterviewRequest) -> dict:
    if payload.action == "question":
        system_prompt = (
            "You are a professional interview coach. Generate one realistic, role-specific interview question and a brief focus note. "
            "Return only a JSON object with string fields question and focus. Avoid protected-class or discriminatory questions."
        )
        user_prompt = f"Generate one interview practice question for this target role: {payload.job_role}"
    else:
        system_prompt = (
            "You are a professional interview coach. Evaluate the answer against the supplied role and question. "
            "Be specific, constructive, and avoid predicting hiring outcomes. Return only JSON with a short overall_assessment string, "
            "a strengths array of 1-4 strings, an improvements array of 1-4 strings, and an example_outline array of 1-4 strings. "
            "Do not repeat unnecessary sensitive personal details from the answer."
        )
        user_prompt = json.dumps({
            "job_role": payload.job_role,
            "question": payload.question,
            "answer": payload.answer,
        })

    parsed = await request_json(system_prompt, user_prompt)

    if payload.action == "question":
        return {
            "action": "question",
            "job_role": payload.job_role,
            "question": _validate_text(parsed.get("question"), "question"),
            "focus": _validate_text(parsed.get("focus"), "focus"),
            "strengths": [],
            "improvements": [],
            "example_outline": [],
        }

    return {
        "action": "feedback",
        "job_role": payload.job_role,
        "question": payload.question,
        "focus": None,
        "overall_assessment": _validate_text(parsed.get("overall_assessment"), "assessment"),
        "strengths": _validate_list(parsed.get("strengths"), "strengths"),
        "improvements": _validate_list(parsed.get("improvements"), "improvements"),
        "example_outline": _validate_list(parsed.get("example_outline"), "example outline"),
    }