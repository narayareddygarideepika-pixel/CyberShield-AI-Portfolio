import json

import httpx

from app.core.config import settings


class AIProviderUnavailable(RuntimeError):
    pass


async def request_json(system_prompt: str, user_prompt: str) -> dict:
    if not settings.ai_api_key.strip():
        raise AIProviderUnavailable("AI features are not configured. Set AI_API_KEY on the backend.")

    base_url = (settings.ai_api_base_url or "https://api.openai.com/v1").rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(
                f"{base_url}/chat/completions",
                headers={"Authorization": f"Bearer {settings.ai_api_key}"},
                json={
                    "model": settings.ai_model,
                    "temperature": 0.4,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        if not isinstance(parsed, dict):
            raise ValueError("Expected a JSON object")
        return parsed
    except (httpx.HTTPError, KeyError, IndexError, TypeError, json.JSONDecodeError, ValueError) as error:
        raise AIProviderUnavailable("The AI provider could not complete this request. Try again later.") from error