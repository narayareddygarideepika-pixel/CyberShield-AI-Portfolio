import json
import unittest
import uuid
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.ai_interview import AIInterviewRequest
from app.services.ai_interview import generate_interview_content
from app.services.ai_provider import AIProviderUnavailable


def mock_provider_response(content: dict):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.headers.get("authorization") != "Bearer test-provider-key":
            return httpx.Response(401)
        body = json.dumps({"choices": [{"message": {"content": json.dumps(content)}}]})
        return httpx.Response(200, json=json.loads(body))

    transport = httpx.MockTransport(handler)
    return httpx.AsyncClient(transport=transport, timeout=45.0)


class AIInterviewServiceTests(unittest.TestCase):
    def test_generates_role_specific_question_through_provider(self):
        response = {"question": "How would you triage a security incident?", "focus": "Explain evidence and prioritization."}
        with patch("app.services.ai_provider.settings.ai_api_key", "test-provider-key"), patch(
            "app.services.ai_provider.httpx.AsyncClient", return_value=mock_provider_response(response)
        ):
            result = __import__("asyncio").run(generate_interview_content(AIInterviewRequest(action="question", job_role="Security analyst")))
        self.assertEqual(result["action"], "question")
        self.assertIn("security incident", result["question"])

    def test_returns_constructive_feedback_from_provider(self):
        response = {
            "overall_assessment": "The answer is clear but needs a measurable outcome.",
            "strengths": ["Explains a concrete action."],
            "improvements": ["Add a measurable result."],
            "example_outline": ["Context", "Action", "Outcome"],
        }
        payload = AIInterviewRequest(action="feedback", job_role="Security analyst", question="Describe an incident.", answer="I triaged an alert.")
        with patch("app.services.ai_provider.settings.ai_api_key", "test-provider-key"), patch(
            "app.services.ai_provider.httpx.AsyncClient", return_value=mock_provider_response(response)
        ):
            result = __import__("asyncio").run(generate_interview_content(payload))
        self.assertIn("measurable outcome", result["overall_assessment"])
        self.assertEqual(result["strengths"], response["strengths"])

    def test_missing_api_key_fails_without_fabricated_answer(self):
        payload = AIInterviewRequest(action="question", job_role="Analyst")
        with patch("app.services.ai_provider.settings.ai_api_key", ""):
            with self.assertRaises(AIProviderUnavailable):
                __import__("asyncio").run(generate_interview_content(payload))


class AIInterviewApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        password = "StrongPass123!"
        self.email = f"interview-{uuid.uuid4().hex[:8]}@example.com"
        self.client.post("/api/auth/register", json={"name": "Interview Test", "email": self.email, "password": password})
        token = self.client.post("/api/auth/login", json={"email": self.email, "password": password}).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {token}"}

    def test_endpoint_requires_auth_validates_empty_answer_and_reports_missing_key(self):
        endpoint = "/api/ai/interview-coach"
        question = {"action": "question", "job_role": "Security analyst"}
        self.assertEqual(self.client.post(endpoint, json=question).status_code, 401)
        invalid = self.client.post(endpoint, json={"action": "feedback", "job_role": "Security analyst", "question": "Question", "answer": " "}, headers=self.headers)
        self.assertEqual(invalid.status_code, 422)
        with patch("app.services.ai_provider.settings.ai_api_key", ""):
            unavailable = self.client.post(endpoint, json=question, headers=self.headers)
        self.assertEqual(unavailable.status_code, 503)
        self.assertIn("not configured", unavailable.json()["detail"])


if __name__ == "__main__":
    unittest.main()