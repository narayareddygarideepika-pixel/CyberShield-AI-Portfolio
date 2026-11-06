import unittest
import uuid

from fastapi.testclient import TestClient

from app.main import app
from app.services.recruiter_analyzer import analyze_recruiter


class RecruiterAnalyzerTests(unittest.TestCase):
    def test_matching_official_identity_details_have_low_risk(self):
        result = analyze_recruiter(
            recruiter_name="Taylor Reed",
            email="taylor@northstarlabs.com",
            company="Northstar Labs",
            website="https://northstarlabs.com/careers",
            message="Please apply through our official careers page.",
        )
        self.assertEqual(result["risk_level"], "low")
        self.assertNotIn("email_domain_mismatch", {item["category"] for item in result["indicators"]})
        self.assertNotIn("job_company_inconsistency", {item["category"] for item in result["indicators"]})

    def test_missing_recruiter_identity_is_reported_without_accusation(self):
        result = analyze_recruiter(company="Northstar Labs", website="https://northstarlabs.com")
        item = next(item for item in result["indicators"] if item["category"] == "recruiter_identity")
        self.assertIn("independently", item["explanation"])
        self.assertNotIn("scammer", item["explanation"].lower())

    def test_personal_email_is_a_contextual_signal(self):
        result = analyze_recruiter(email="recruiter@gmail.com", company="Northstar Labs")
        self.assertIn("informal_channel", {item["category"] for item in result["indicators"]})

    def test_email_and_website_domain_mismatch_is_detected(self):
        result = analyze_recruiter(email="talent@unrelatedmail.com", company="Northstar Labs", website="https://northstarlabs.com")
        self.assertIn("email_domain_mismatch", {item["category"] for item in result["indicators"]})

    def test_company_and_website_mismatch_is_cautious(self):
        result = analyze_recruiter(company="Northstar Labs", website="https://differentbrand.com")
        item = next(item for item in result["indicators"] if item["category"] == "company_domain_mismatch")
        self.assertIn("heuristic", item["explanation"])

    def test_message_payment_pressure_and_sensitive_request_are_detected(self):
        result = analyze_recruiter(
            company="Northstar Labs",
            recruiter_name="Taylor Reed",
            message="Pay a registration fee today and send your OTP: 829174 to confirm.",
        )
        categories = {item["category"] for item in result["indicators"]}
        self.assertTrue({"payment_request", "urgency_pressure", "sensitive_information"}.issubset(categories))
        self.assertNotIn("829174", str(result))

    def test_message_links_are_analyzed_without_opening(self):
        result = analyze_recruiter(message="Apply at http://bit.ly/recruit-now", company="Northstar Labs")
        self.assertIn("suspicious_link", {item["category"] for item in result["indicators"]})

    def test_informal_exclusive_channel_is_not_a_definitive_verdict(self):
        result = analyze_recruiter(message="Contact me only through Telegram.", company="Northstar Labs")
        item = next(item for item in result["indicators"] if item["category"] == "informal_channel")
        self.assertIn("does not establish fraud", item["explanation"])

    def test_multiple_indicators_raise_risk_but_do_not_label_a_person(self):
        result = analyze_recruiter(
            company="Northstar Labs",
            message="Guaranteed job. Pay a registration fee today and send your OTP: 918273. Contact us only through WhatsApp.",
        )
        self.assertGreaterEqual(result["risk_score"], 50)
        self.assertNotIn("scammer", result["summary"].lower())

    def test_unrealistic_recruitment_claims_are_warned_about(self):
        result = analyze_recruiter(
            recruiter_name="Ava Stone",
            company="Northstar Labs",
            message="Earn ₹1,20,000 per month with no experience and immediate onboarding.",
        )
        categories = {item["category"] for item in result["indicators"]}
        self.assertIn("recruitment_claim", categories)
        self.assertIn("urgency_pressure", categories)
        self.assertGreaterEqual(result["risk_score"], 20)
        self.assertTrue(any("independent" in item["explanation"].lower() for item in result["indicators"]))

    def test_company_or_role_details_are_flagged_when_generic(self):
        result = analyze_recruiter(
            recruiter_name="Ava Stone",
            message="We are looking for a candidate for a remote job and we need details immediately.",
        )
        categories = {item["category"] for item in result["indicators"]}
        self.assertTrue({"company_information", "recruitment_claim"}.issubset(categories))

    def test_suspicious_recruiter_email_and_company_domain_are_detected_together(self):
        result = analyze_recruiter(
            recruiter_name="Ava Stone",
            email="ava.stone@outlook.com",
            company="Northstar Labs",
            website="https://northstarlabs.com",
            message="Please pay a small processing fee today and send your personal details.",
        )
        categories = {item["category"] for item in result["indicators"]}
        self.assertTrue({"informal_channel", "payment_request", "sensitive_information"}.issubset(categories))
        self.assertIn("email_domain_mismatch", categories)

    def test_missing_identity_and_company_details_are_not_verdicts(self):
        result = analyze_recruiter(message="We need your personal details and a quick deposit before your interview.")
        self.assertEqual(result["risk_level"], "high")
        self.assertIn("recruiter_identity", {item["category"] for item in result["indicators"]})
        self.assertNotIn("definitely fraudulent", result["summary"].lower())




class RecruiterPhase10Tests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.user_email = f"phase10-{uuid.uuid4().hex[:8]}@example.com"
        self.user_email_two = f"phase10-{uuid.uuid4().hex[:8]}@example.com"
        self.user_password = "StrongPass123!"

        self.client.post("/api/auth/register", json={"name": "Phase10 User", "email": self.user_email, "password": self.user_password})
        self.client.post("/api/auth/register", json={"name": "Phase10 User 2", "email": self.user_email_two, "password": self.user_password})

        self.token = self.client.post("/api/auth/login", json={"email": self.user_email, "password": self.user_password}).json()["access_token"]
        self.token_two = self.client.post("/api/auth/login", json={"email": self.user_email_two, "password": self.user_password}).json()["access_token"]

    def _create_check(self, *, token, payload):
        return self.client.post("/api/recruiters/check", json=payload, headers={"Authorization": f"Bearer {token}"})

    def test_empty_recruiter_history_and_analytics(self):
        history = self.client.get("/api/recruiters", headers={"Authorization": f"Bearer {self.token}"})
        analytics = self.client.get("/api/recruiters/analytics", headers={"Authorization": f"Bearer {self.token}"})
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.json(), [])
        self.assertEqual(analytics.status_code, 200)
        payload = analytics.json()
        self.assertEqual(payload["total_checks"], 0)
        self.assertEqual(payload["low_risk_count"], 0)
        self.assertEqual(payload["high_risk_count"], 0)

    def test_recruiter_analytics_for_low_risk_and_mixed_levels(self):
        self._create_check(token=self.token, payload={
            "recruiter_name": "Taylor Reed",
            "email": "taylor@northstarlabs.com",
            "company": "Northstar Labs",
            "website": "https://northstarlabs.com/careers",
            "message": "Please apply through our official careers page.",
        })
        self._create_check(token=self.token, payload={
            "recruiter_name": "Ava Stone",
            "company": "Northstar Labs",
            "message": "We need your personal details and a quick deposit before your interview.",
        })
        self._create_check(token=self.token, payload={
            "recruiter_name": "Alex Moore",
            "company": "Northstar Labs",
            "message": "Earn ₹1,20,000 per month with no experience and immediate onboarding.",
        })
        response = self.client.get("/api/recruiters/analytics", headers={"Authorization": f"Bearer {self.token}"})
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["total_checks"], 3)
        self.assertGreaterEqual(payload["high_risk_count"], 1)
        self.assertGreaterEqual(payload["medium_risk_count"], 1)
        self.assertGreaterEqual(payload["low_risk_count"], 1)
        self.assertGreaterEqual(len(payload["recent_high_risk_checks"]), 1)

    def test_recruiter_analytics_are_owner_scoped(self):
        self._create_check(token=self.token, payload={
            "recruiter_name": "Ava Stone",
            "company": "Northstar Labs",
            "message": "Pay a registration fee today and send your OTP: 829174 to confirm.",
        })
        response = self.client.get("/api/recruiters/analytics", headers={"Authorization": f"Bearer {self.token_two}"})
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["total_checks"], 0)
        self.assertEqual(payload["risk_distribution"]["high"], 0)

    def test_recruiter_history_detail_and_delete_are_owner_scoped(self):
        created = self._create_check(token=self.token, payload={
            "recruiter_name": "Taylor Reed",
            "company": "Northstar Labs",
            "message": "Please apply through our official careers page.",
        })
        self.assertEqual(created.status_code, 201)
        check_id = created.json()["check_id"]
        other_headers = {"Authorization": f"Bearer {self.token_two}"}

        other_history = self.client.get("/api/recruiters", headers=other_headers)
        other_detail = self.client.get(f"/api/recruiters/{check_id}", headers=other_headers)
        other_delete = self.client.delete(f"/api/recruiters/{check_id}", headers=other_headers)
        self.assertEqual(other_history.status_code, 200)
        self.assertEqual(other_history.json(), [])
        self.assertEqual(other_detail.status_code, 404)
        self.assertEqual(other_delete.status_code, 404)
        self.assertEqual(self.client.get(f"/api/recruiters/{check_id}", headers={"Authorization": f"Bearer {self.token}"}).status_code, 200)

        malformed = self.client.post(
            "/api/recruiters/check",
            json={"message": ""},
            headers={"Authorization": f"Bearer {self.token}"},
        )
        invalid_filter = self.client.get(
            "/api/recruiters",
            params={"risk_level": "unknown"},
            headers={"Authorization": f"Bearer {self.token}"},
        )
        self.assertEqual(malformed.status_code, 422)
        self.assertEqual(invalid_filter.status_code, 422)

    def test_high_risk_alert_creation_and_deduplication(self):
        payload = {
            "recruiter_name": "Ava Stone",
            "company": "Northstar Labs",
            "message": "Pay a registration fee today and send your OTP: 829174 to confirm.",
        }
        first = self._create_check(token=self.token, payload=payload)
        self.assertEqual(first.status_code, 201)
        dashboard = self.client.get("/api/dashboard", headers={"Authorization": f"Bearer {self.token}"})
        self.assertEqual(dashboard.status_code, 200)
        alerts = dashboard.json()["recent_alerts"]
        self.assertTrue(any(alert["alert_type"] == "recruiter_check" and "High-risk recruiter" in alert["title"] for alert in alerts))

        second = self._create_check(token=self.token, payload=payload)
        self.assertEqual(second.status_code, 201)
        dashboard_after = self.client.get("/api/dashboard", headers={"Authorization": f"Bearer {self.token}"})
        high_risk_alerts = [alert for alert in dashboard_after.json()["recent_alerts"] if alert["alert_type"] == "recruiter_check" and alert["title"] == "High-risk recruiter review"]
        self.assertEqual(len(high_risk_alerts), 1)

    def test_normal_recruiter_check_does_not_create_high_risk_alert(self):
        response = self._create_check(token=self.token, payload={
            "recruiter_name": "Taylor Reed",
            "email": "taylor@northstarlabs.com",
            "company": "Northstar Labs",
            "website": "https://northstarlabs.com/careers",
            "message": "Please apply through our official careers page.",
        })
        self.assertEqual(response.status_code, 201)
        dashboard = self.client.get("/api/dashboard", headers={"Authorization": f"Bearer {self.token}"})
        alerts = dashboard.json()["recent_alerts"]
        self.assertFalse(any(alert["alert_type"] == "recruiter_check" and alert["title"] == "High-risk recruiter review" for alert in alerts))

    def test_unauthorized_analytics_access(self):
        response = self.client.get("/api/recruiters/analytics")
        self.assertEqual(response.status_code, 401)

    def test_history_filtering_by_risk_level(self):
        self._create_check(token=self.token, payload={"recruiter_name": "Ava Stone", "company": "Northstar Labs", "message": "Pay a registration fee today and send your OTP: 829174 to confirm."})
        self._create_check(token=self.token, payload={"recruiter_name": "Taylor Reed", "email": "taylor@northstarlabs.com", "company": "Northstar Labs", "website": "https://northstarlabs.com/careers", "message": "Please apply through our official careers page."})
        response = self.client.get("/api/recruiters", params={"risk_level": "high"}, headers={"Authorization": f"Bearer {self.token}"})
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(len(payload), 1)
        self.assertEqual(payload[0]["risk_level"], "high")


if __name__ == "__main__":
    unittest.main()