import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


class FakeSession:
    def __init__(self, should_fail=False):
        self.should_fail = should_fail
        self.context_exited = False

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.context_exited = True
        return False

    def execute(self, statement):
        if self.should_fail:
            raise RuntimeError("database unavailable")


class HealthEndpointTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_endpoints_return_503_when_database_check_fails(self):
        paths = ("/health", "/api/v1/health")
        sessions = [FakeSession(should_fail=True) for _ in paths]
        with patch("app.api.v1.health.SessionLocal", side_effect=sessions):
            for path, session in zip(paths, sessions):
                with self.subTest(path=path):
                    response = self.client.get(path)
                    self.assertEqual(response.status_code, 503)
                    self.assertFalse(response.json()["ok"])
                    self.assertFalse(response.json()["database"]["connected"])
                    self.assertTrue(session.context_exited)

    def test_health_endpoints_remain_healthy_when_database_check_succeeds(self):
        paths = ("/health", "/api/v1/health")
        sessions = [FakeSession() for _ in paths]
        with patch("app.api.v1.health.SessionLocal", side_effect=sessions):
            for path, session in zip(paths, sessions):
                with self.subTest(path=path):
                    response = self.client.get(path)
                    self.assertEqual(response.status_code, 200)
                    self.assertTrue(response.json()["ok"])
                    self.assertTrue(response.json()["database"]["connected"])
                    self.assertTrue(session.context_exited)
