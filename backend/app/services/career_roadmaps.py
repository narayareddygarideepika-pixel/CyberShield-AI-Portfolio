from app.schemas.career_roadmaps import CareerRoadmapContent, CareerRoadmapRequest
from app.services.ai_provider import AIProviderUnavailable, request_json


def _validate_text(value: object, field: str, max_length: int = 500) -> str:
    if not isinstance(value, str) or not value.strip() or len(value) > max_length:
        raise AIProviderUnavailable(f"The AI provider returned an invalid {field}.")
    return value.strip()


def _validate_text_list(value: object, field: str, minimum: int, maximum: int) -> list[str]:
    if not isinstance(value, list) or not minimum <= len(value) <= maximum:
        raise AIProviderUnavailable(f"The AI provider returned an invalid {field}.")
    return [_validate_text(item, field) for item in value]


async def generate_career_roadmap(payload: CareerRoadmapRequest) -> dict:
    system_prompt = (
        "You are a career development coach. Create a practical, role-specific learning roadmap using the learner's current skills "
        "and weekly time budget. Be realistic, sequential, and avoid promises of employment. Return only JSON with: "
        "role_summary (string), skills_to_build (array of 4-8 strings), stages (array of 3-5 objects). "
        "Each stage must have title, duration, objectives (2-4 strings), project (one string), milestones (2-4 strings)."
    )
    user_prompt = (
        f"Target role: {payload.target_role}\n"
        f"Current skills: {payload.current_skills or 'Not provided'}\n"
        f"Available learning time: {payload.hours_per_week} hours per week"
    )
    parsed = await request_json(system_prompt, user_prompt)

    skills = _validate_text_list(parsed.get("skills_to_build"), "skills list", 4, 8)
    raw_stages = parsed.get("stages")
    if not isinstance(raw_stages, list) or not 3 <= len(raw_stages) <= 5:
        raise AIProviderUnavailable("The AI provider returned an invalid roadmap.")

    stages = []
    for raw_stage in raw_stages:
        if not isinstance(raw_stage, dict):
            raise AIProviderUnavailable("The AI provider returned an invalid roadmap stage.")
        stages.append({
            "title": _validate_text(raw_stage.get("title"), "stage title", 120),
            "duration": _validate_text(raw_stage.get("duration"), "stage duration", 80),
            "objectives": _validate_text_list(raw_stage.get("objectives"), "stage objectives", 2, 4),
            "project": _validate_text(raw_stage.get("project"), "stage project", 500),
            "milestones": _validate_text_list(raw_stage.get("milestones"), "stage milestones", 2, 4),
        })

    content = CareerRoadmapContent(
        role_summary=_validate_text(parsed.get("role_summary"), "role summary", 1000),
        skills_to_build=skills,
        stages=stages,
    )
    return content.model_dump(mode="json")