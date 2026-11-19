import uuid
import unittest

from fastapi.testclient import TestClient

from app.main import app


class Phase12AccountAndAlertTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.password = "StrongPass123!"
        self.email_one = f"phase12-{uuid.uuid4().hex[:8]}@example.com"
        self.email_two = f"phase12-{uuid.uuid4().hex[:8]}@example.com"
        self.client.post("/api/auth/register", json={"name": "Phase 12 One", "email": self.email_one, "password": self.password})
        self.client.post("/api/auth/register", json={"name": "Phase 12 Two", "email": self.email_two, "password": self.password})
        self.token_one = self.client.post("/api/auth/login", json={"email": self.email_one, "password": self.password}).json()["access_token"]
        self.token_two = self.client.post("/api/auth/login", json={"email": self.email_two, "password": self.password}).json()["access_token"]
        self.headers_one = {"Authorization": f"Bearer {self.token_one}"}
        self.headers_two = {"Authorization": f"Bearer {self.token_two}"}

    def test_profile_update_changes_only_authenticated_user(self):
        response = self.client.patch("/api/auth/me", json={"name": "Updated Phase 12 User"}, headers=self.headers_one)
        other = self.client.get("/api/auth/me", headers=self.headers_two)
        malformed = self.client.patch("/api/auth/me", json={"name": "  "}, headers=self.headers_one)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["name"], "Updated Phase 12 User")
        self.assertEqual(other.json()["name"], "Phase 12 Two")
        self.assertEqual(malformed.status_code, 422)

    def test_preferences_are_persistent_owner_scoped_and_control_dashboard_display(self):
        defaults = {
            "default_dashboard": "command_center",
            "compact_mode": False,
            "show_dashboard_alerts": True,
        }
        own_defaults = self.client.get("/api/settings/preferences", headers=self.headers_one)
        other_defaults = self.client.get("/api/settings/preferences", headers=self.headers_two)
        self.assertEqual(own_defaults.status_code, 200)
        self.assertEqual(own_defaults.json(), defaults)
        self.assertEqual(other_defaults.json(), defaults)

        check = self.client.post(
            "/api/recruiters/check",
            json={
                "recruiter_name": "Ava Stone",
                "company": "Northstar Labs",
                "message": "We need your personal details and a quick deposit before your interview.",
            },
            headers=self.headers_one,
        )
        self.assertEqual(check.status_code, 201)

        updated = {
            "default_dashboard": "security_center",
            "compact_mode": True,
            "show_dashboard_alerts": False,
        }
        saved = self.client.put("/api/settings/preferences", json=updated, headers=self.headers_one)
        reloaded = self.client.get("/api/settings/preferences", headers=self.headers_one)
        other_reloaded = self.client.get("/api/settings/preferences", headers=self.headers_two)
        dashboard = self.client.get("/api/dashboard", headers=self.headers_one)
        notification_feed = self.client.get("/api/alerts", headers=self.headers_one)
        malformed = self.client.put(
            "/api/settings/preferences",
            json={**updated, "default_dashboard": "https://example.com"},
            headers=self.headers_one,
        )
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.json(), updated)
        self.assertEqual(reloaded.json(), updated)
        self.assertEqual(other_reloaded.json(), defaults)
        self.assertEqual(dashboard.json()["recent_alerts"], [])
        self.assertEqual(len(notification_feed.json()["alerts"]), 1)
        self.assertEqual(malformed.status_code, 422)
        self.assertEqual(self.client.get("/api/settings/preferences").status_code, 401)

    def test_resume_draft_history_is_persistent_owner_scoped_and_activity_linked(self):
        content = {
            "name": "Jordan Example",
            "email": "jordan@example.com",
            "phone": "555-0100",
            "location": "Seattle",
            "summary": "Early-career analyst.",
            "skills": "SQL, Python",
            "experience": "Data intern",
            "education": "BS Information Systems",
        }
        self.assertEqual(self.client.get("/api/resume-drafts").status_code, 401)
        created = self.client.post("/api/resume-drafts", json=content, headers=self.headers_one)
        self.assertEqual(created.status_code, 201)
        draft_id = created.json()["id"]

        owner_list = self.client.get("/api/resume-drafts", headers=self.headers_one)
        other_list = self.client.get("/api/resume-drafts", headers=self.headers_two)
        owner_detail = self.client.get(f"/api/resume-drafts/{draft_id}", headers=self.headers_one)
        other_detail = self.client.get(f"/api/resume-drafts/{draft_id}", headers=self.headers_two)
        malformed = self.client.post("/api/resume-drafts", json={"name": ""}, headers=self.headers_one)
        invalid_id = self.client.get("/api/resume-drafts/not-an-id", headers=self.headers_one)
        self.assertEqual(len(owner_list.json()), 1)
        self.assertEqual(other_list.json(), [])
        self.assertEqual(owner_detail.json()["content"]["education"], content["education"])
        self.assertEqual(other_detail.status_code, 404)
        self.assertEqual(malformed.status_code, 422)
        self.assertEqual(invalid_id.status_code, 422)

        activity = self.client.get("/api/activity", headers=self.headers_one).json()
        resume_activity = next(entry for entry in activity if entry["activity_type"] == "resume_draft")
        self.assertEqual(resume_activity["href"], "/resume-builder/history")
        self.assertEqual(
            self.client.get("/api/activity", headers=self.headers_two).json(),
            [],
        )

        deleted = self.client.delete(f"/api/resume-drafts/{draft_id}", headers=self.headers_one)
        missing = self.client.get(f"/api/resume-drafts/{draft_id}", headers=self.headers_one)
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(missing.status_code, 404)
        self.assertFalse(any(entry["activity_type"] == "resume_draft" for entry in self.client.get("/api/activity", headers=self.headers_one).json()))

    def test_alerts_are_owner_scoped_and_read_state_is_mutable(self):
        created = self.client.post(
            "/api/recruiters/check",
            json={
                "recruiter_name": "Ava Stone",
                "company": "Northstar Labs",
                "message": "We need your personal details and a quick deposit before your interview.",
            },
            headers=self.headers_one,
        )
        self.assertEqual(created.status_code, 201)

        own_alerts = self.client.get("/api/alerts", headers=self.headers_one)
        other_alerts = self.client.get("/api/alerts", headers=self.headers_two)
        self.assertEqual(own_alerts.status_code, 200)
        self.assertEqual(len(own_alerts.json()["alerts"]), 1)
        self.assertEqual(own_alerts.json()["unread_count"], 1)
        self.assertEqual(other_alerts.json()["alerts"], [])

        alert_id = own_alerts.json()["alerts"][0]["id"]
        marked_read = self.client.patch(
            f"/api/alerts/{alert_id}/read",
            json={"is_read": True},
            headers=self.headers_one,
        )
        other_mark = self.client.patch(
            f"/api/alerts/{alert_id}/read",
            json={"is_read": True},
            headers=self.headers_two,
        )
        malformed_read = self.client.patch(
            f"/api/alerts/{alert_id}/read",
            json={},
            headers=self.headers_one,
        )
        unread = self.client.get("/api/alerts", params={"unread_only": True}, headers=self.headers_one)
        self.assertEqual(marked_read.status_code, 200)
        self.assertTrue(marked_read.json()["is_read"])
        self.assertEqual(other_mark.status_code, 404)
        self.assertEqual(malformed_read.status_code, 422)
        self.assertEqual(unread.json()["alerts"], [])
        self.assertEqual(unread.json()["unread_count"], 0)

    def test_activity_aggregates_existing_recruiter_and_alert_records_by_owner(self):
        created = self.client.post(
            "/api/recruiters/check",
            json={
                "recruiter_name": "Ava Stone",
                "company": "Northstar Labs",
                "message": "We need your personal details and a quick deposit before your interview.",
            },
            headers=self.headers_one,
        )
        self.assertEqual(created.status_code, 201)
        own_activity = self.client.get("/api/activity", headers=self.headers_one)
        other_activity = self.client.get("/api/activity", headers=self.headers_two)
        recruiter_entry = next(item for item in own_activity.json() if item["activity_type"] == "recruiter")
        alert_entry = next(item for item in own_activity.json() if item["activity_type"] == "alert")

        self.assertEqual(own_activity.status_code, 200)
        self.assertEqual(recruiter_entry["risk_level"], "high")
        self.assertEqual(recruiter_entry["href"], f"/recruiter-checker/history/{created.json()['check_id']}")
        self.assertEqual(alert_entry["href"], "/alerts")
        self.assertEqual(other_activity.json(), [])
        self.assertEqual(self.client.get("/api/activity").status_code, 401)

    def test_file_storage_upload_list_download_delete_is_owner_scoped(self):
        headers = {**self.headers_one, "X-File-Name": "resume.txt", "Content-Type": "text/plain"}
        upload = self.client.post("/api/files", content=b"Private resume contents", headers=headers)
        self.assertEqual(upload.status_code, 201)
        file_id = upload.json()["id"]

        own_files = self.client.get("/api/files", headers=self.headers_one)
        other_files = self.client.get("/api/files", headers=self.headers_two)
        download = self.client.get(f"/api/files/{file_id}/download", headers=self.headers_one)
        other_download = self.client.get(f"/api/files/{file_id}/download", headers=self.headers_two)
        other_delete = self.client.delete(f"/api/files/{file_id}", headers=self.headers_two)
        unauthorized = self.client.get("/api/files")
        self.assertEqual(own_files.status_code, 200)
        self.assertEqual(len(own_files.json()), 1)
        self.assertEqual(other_files.json(), [])
        self.assertEqual(download.content, b"Private resume contents")
        self.assertIn("attachment", download.headers["content-disposition"])
        self.assertEqual(other_download.status_code, 404)
        self.assertEqual(other_delete.status_code, 404)
        self.assertEqual(unauthorized.status_code, 401)

        invalid_type = self.client.post(
            "/api/files",
            content=b"binary",
            headers={**self.headers_one, "X-File-Name": "payload.exe", "Content-Type": "application/octet-stream"},
        )
        mismatched_content = self.client.post(
            "/api/files",
            content=b"not a real png",
            headers={**self.headers_one, "X-File-Name": "fake.png", "Content-Type": "image/png"},
        )
        oversized = self.client.post(
            "/api/files",
            content=b"x" * (5 * 1024 * 1024 + 1),
            headers={**self.headers_one, "X-File-Name": "large.txt", "Content-Type": "text/plain"},
        )
        removed = self.client.delete(f"/api/files/{file_id}", headers=self.headers_one)
        self.assertEqual(invalid_type.status_code, 415)
        self.assertEqual(mismatched_content.status_code, 415)
        self.assertEqual(oversized.status_code, 413)
        self.assertEqual(removed.status_code, 204)
        self.assertEqual(self.client.get("/api/files", headers=self.headers_one).json(), [])

    def test_job_offer_scans_are_persistent_owner_scoped_and_validate_input(self):
        self.assertEqual(self.client.get("/api/job-offers").status_code, 401)
        self.assertEqual(
            self.client.post("/api/job-offers/analyze", json={"content": " "}, headers=self.headers_one).status_code,
            422,
        )

        created = self.client.post(
            "/api/job-offers/analyze",
            json={"content": "Pay a registration fee before your interview.", "company_name": "Example Labs"},
            headers=self.headers_one,
        )
        self.assertEqual(created.status_code, 201)
        scan_id = created.json()["scan_id"]

        owner_list = self.client.get("/api/job-offers", headers=self.headers_one)
        other_list = self.client.get("/api/job-offers", headers=self.headers_two)
        owner_detail = self.client.get(f"/api/job-offers/{scan_id}", headers=self.headers_one)
        other_detail = self.client.get(f"/api/job-offers/{scan_id}", headers=self.headers_two)
        self.assertEqual([scan["scan_id"] for scan in owner_list.json()], [scan_id])
        self.assertEqual(other_list.json(), [])
        self.assertEqual(owner_detail.status_code, 200)
        self.assertIn("payment_request", {item["category"] for item in owner_detail.json()["indicators"]})
        self.assertEqual(other_detail.status_code, 404)

    def test_fraud_scans_are_persistent_owner_scoped_and_validate_input(self):
        self.assertEqual(self.client.get("/api/fraud").status_code, 401)
        self.assertEqual(
            self.client.post("/api/fraud/analyze", json={"content": " "}, headers=self.headers_one).status_code,
            422,
        )

        created = self.client.post(
            "/api/fraud/analyze",
            json={"content": "SMS: Pay a fee today and send your OTP: 123456."},
            headers=self.headers_one,
        )
        self.assertEqual(created.status_code, 201)
        scan_id = created.json()["scan_id"]

        owner_list = self.client.get("/api/fraud", headers=self.headers_one)
        other_list = self.client.get("/api/fraud", headers=self.headers_two)
        owner_detail = self.client.get(f"/api/fraud/{scan_id}", headers=self.headers_one)
        other_detail = self.client.get(f"/api/fraud/{scan_id}", headers=self.headers_two)
        self.assertEqual([scan["scan_id"] for scan in owner_list.json()], [scan_id])
        self.assertEqual(other_list.json(), [])
        self.assertEqual(owner_detail.status_code, 200)
        self.assertNotIn("123456", str(owner_detail.json()))
        self.assertEqual(other_detail.status_code, 404)

    def test_phishing_scans_are_persistent_owner_scoped_and_validate_input(self):
        self.assertEqual(self.client.get("/api/phishing").status_code, 401)
        self.assertEqual(
            self.client.post("/api/phishing/analyze", json={"url": "javascript:alert(1)"}, headers=self.headers_one).status_code,
            422,
        )

        created = self.client.post(
            "/api/phishing/analyze",
            json={"url": "https://careers.example.org/jobs?token=phase15-secret"},
            headers=self.headers_one,
        )
        self.assertEqual(created.status_code, 201)
        scan_id = created.json()["scan_id"]

        owner_list = self.client.get("/api/phishing", headers=self.headers_one)
        other_list = self.client.get("/api/phishing", headers=self.headers_two)
        owner_detail = self.client.get(f"/api/phishing/{scan_id}", headers=self.headers_one)
        other_detail = self.client.get(f"/api/phishing/{scan_id}", headers=self.headers_two)
        self.assertEqual([scan["scan_id"] for scan in owner_list.json()], [scan_id])
        self.assertEqual(other_list.json(), [])
        self.assertEqual(owner_detail.status_code, 200)
        self.assertNotIn("phase15-secret", owner_detail.json()["url"])
        self.assertEqual(other_detail.status_code, 404)

    def test_login_attempts_are_rate_limited(self):
        email = f"rate-limit-{uuid.uuid4().hex[:8]}@example.com"
        for _ in range(5):
            response = self.client.post(
                "/api/auth/login",
                json={"email": email, "password": "WrongPassword123!"},
            )
            self.assertEqual(response.status_code, 401)

        throttled = self.client.post(
            "/api/auth/login",
            json={"email": email, "password": "WrongPassword123!"},
        )
        self.assertEqual(throttled.status_code, 429)
        self.assertIn("Too many attempts", throttled.json()["detail"])