import json
import unittest
import uuid
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from app.main import app


ROADMAP_CONTENT = {
    "role_summary": "Build a foundation in security operations and incident response.",
    "skills_to_build": ["Networking fundamentals", "Linux administration", "Python scripting", "Incident response"],
    "stages": [
        {
            "title": "Foundations",
            "duration": "Weeks 1-4",
            "objectives": ["Review networking", "Practice Linux basics"],
            "project": "Document a small home lab.",
            "milestones": ["Explain a TCP handshake", "Write basic shell commands"],
        },
        {
            "title": "Analysis skills",
            "duration": "Weeks 5-8",
            "objectives": ["Read common logs", "Practice Python parsing"],
            "project": "Build a log triage notebook.",
            "milestones": ["Parse a sample log", "Write investigation notes"],
        },
        {
            "title": "Portfolio and practice",
            "duration": "Weeks 9-12",
            "objectives": ["Practice incident response", "Communicate findings"],
            "project": "Publish a sanitized incident report.",
            "milestones": ["Complete a tabletop exercise", "Review report with a peer"],
        },
    ],
}


def mock_provider_response(content: dict):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.headers.get("authorization") != "Bearer test-provider-key":
            return httpx.Response(401)
        body = json.dumps({"choices": [{"message": {"content": json.dumps(content)}}]})
        return httpx.Response(200, json=json.loads(body))

    return httpx.AsyncClient(transport=httpx.MockTransport(handler), timeout=45.0)


class CareerRoadmapApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.password = "StrongPass123!"
        self.email_one = f"roadmap-{uuid.uuid4().hex[:8]}@example.com"
        self.email_two = f"roadmap-{uuid.uuid4().hex[:8]}@example.com"
        for name, email in (("Roadmap One", self.email_one), ("Roadmap Two", self.email_two)):
            self.client.post("/api/auth/register", json={"name": name, "email": email, "password": self.password})
        self.token_one = self.client.post("/api/auth/login", json={"email": self.email_one, "password": self.password}).json()["access_token"]
        self.token_two = self.client.post("/api/auth/login", json={"email": self.email_two, "password": self.password}).json()["access_token"]
        self.headers_one = {"Authorization": f"Bearer {self.token_one}"}
        self.headers_two = {"Authorization": f"Bearer {self.token_two}"}

    def test_roadmaps_are_ai_generated_persisted_owner_scoped_and_deletable(self):
        endpoint = "/api/career-roadmaps"
        payload = {"target_role": "Security analyst", "current_skills": "Basic Python", "hours_per_week": 5}
        self.assertEqual(self.client.get(endpoint).status_code, 401)
        self.assertEqual(self.client.post(endpoint, json={**payload, "target_role": " "}, headers=self.headers_one).status_code, 422)
        with patch("app.services.ai_provider.settings.ai_api_key", ""):
            unavailable = self.client.post(endpoint, json=payload, headers=self.headers_one)
        self.assertEqual(unavailable.status_code, 503)
        self.assertEqual(self.client.get(endpoint, headers=self.headers_one).json(), [])

        with patch("app.services.ai_provider.settings.ai_api_key", "test-provider-key"), patch(
            "app.services.ai_provider.httpx.AsyncClient", return_value=mock_provider_response(ROADMAP_CONTENT)
        ):
            created = self.client.post(endpoint, json=payload, headers=self.headers_one)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["target_role"], "Security analyst")
        self.assertEqual(len(created.json()["stages"]), 3)
        roadmap_id = created.json()["id"]

        owner_list = self.client.get(endpoint, headers=self.headers_one)
        other_list = self.client.get(endpoint, headers=self.headers_two)
        owner_detail = self.client.get(f"{endpoint}/{roadmap_id}", headers=self.headers_one)
        other_detail = self.client.get(f"{endpoint}/{roadmap_id}", headers=self.headers_two)
        self.assertEqual([item["id"] for item in owner_list.json()], [roadmap_id])
        self.assertEqual(other_list.json(), [])
        self.assertEqual(owner_detail.json()["skills_to_build"], ROADMAP_CONTENT["skills_to_build"])
        self.assertEqual(other_detail.status_code, 404)
        self.assertEqual(self.client.delete(f"{endpoint}/{roadmap_id}", headers=self.headers_two).status_code, 404)
        self.assertEqual(self.client.delete(f"{endpoint}/{roadmap_id}", headers=self.headers_one).status_code, 204)
        self.assertEqual(self.client.get(f"{endpoint}/{roadmap_id}", headers=self.headers_one).status_code, 404)


if __name__ == "__main__":
    unittest.main()
