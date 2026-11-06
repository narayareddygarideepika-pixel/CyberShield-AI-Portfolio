import unittest

from app.services.job_offer_analyzer import analyze_job_offer, redact_sensitive_values


class JobOfferAnalyzerTests(unittest.TestCase):
    def test_normal_recruitment_message_has_no_payment_signal(self):
        result = analyze_job_offer(
            "Thank you for applying for the Software Engineering Intern position. "
            "Our recruitment team will review your application. Shortlisted candidates "
            "will be contacted through the company's official recruitment process. "
            "No payment is required to apply."
        )
        categories = {item["category"] for item in result["indicators"]}
        self.assertNotIn("payment_request", categories)
        self.assertEqual(result["risk_level"], "low")

    def test_registration_fee_request_is_explained_with_evidence(self):
        result = analyze_job_offer("Pay a registration fee before your interview.")
        payment = next(item for item in result["indicators"] if item["category"] == "payment_request")
        self.assertIn("registration fee", payment["evidence"][0].lower())
        self.assertTrue(any("Do not send money" in item for item in result["recommendations"]))

    def test_amount_and_explanatory_words_between_payment_action_and_fee_are_detected(self):
        result = analyze_job_offer("Pay ₹2,000 as a registration and document verification fee today.")
        self.assertIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_bare_fee_mention_is_not_a_payment_request(self):
        result = analyze_job_offer("The registration fee is waived for this program.")
        self.assertNotIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_missing_company_details_are_not_fabricated_as_evidence(self):
        result = analyze_job_offer("A role is available. Contact us to learn more.")
        company = next(item for item in result["indicators"] if item["category"] == "company_information")
        self.assertEqual(company["evidence"], [])
        self.assertIn("Not provided:", company["explanation"])

    def test_guaranteed_employment_is_detected(self):
        result = analyze_job_offer("We guarantee employment and guaranteed selection.")
        self.assertIn("guaranteed_employment", {item["category"] for item in result["indicators"]})

    def test_urgency_pressure_is_detected(self):
        result = analyze_job_offer("Today only. Act immediately or your selection expires.")
        self.assertIn("urgency_pressure", {item["category"] for item in result["indicators"]})

    def test_sensitive_identity_and_authentication_requests_are_detected(self):
        result = analyze_job_offer("Send your Aadhaar, PAN and OTP: 123456 immediately.")
        item = next(item for item in result["indicators"] if item["category"] == "sensitive_information")
        self.assertTrue(item["evidence"])
        self.assertTrue(any("Do not share OTPs" in recommendation for recommendation in result["recommendations"]))
        self.assertNotIn("123456", str(result))

    def test_high_income_combined_with_no_experience_is_detected(self):
        result = analyze_job_offer("Earn ₹80,000 per month with no experience required.")
        self.assertIn("unrealistic_offer", {item["category"] for item in result["indicators"]})

    def test_shortened_http_url_is_flagged_as_structural_only(self):
        result = analyze_job_offer("Apply here: http://bit.ly/job-start")
        item = next(item for item in result["indicators"] if item["category"] == "link_structure")
        self.assertIn("http://bit.ly/job-start", item["evidence"])
        self.assertIn("does not determine whether a URL is malicious", item["explanation"])

    def test_remote_access_request_is_detected(self):
        result = analyze_job_offer("Install AnyDesk and give remote access for the interview.")
        self.assertIn("software_installation", {item["category"] for item in result["indicators"]})

    def test_multiple_categories_raise_the_risk_without_definitive_scam_claim(self):
        result = analyze_job_offer(
            "Pay a registration fee today. Guaranteed job. Send your OTP: 123456. "
            "Install AnyDesk for immediate joining."
        )
        self.assertGreaterEqual(result["risk_score"], 50)
        self.assertIn(result["risk_level"], {"high", "critical"})
        self.assertNotIn("scam", result["summary"].lower())

    def test_duplicate_payment_phrase_does_not_inflate_score(self):
        phrase = "Pay a registration fee before your interview."
        single = analyze_job_offer(phrase)
        repeated = analyze_job_offer(f"{phrase} {phrase}")
        self.assertEqual(single["risk_score"], repeated["risk_score"])

    def test_embedded_authentication_secret_is_redacted_before_storage(self):
        safe_text = redact_sensitive_values(
            "Send OTP: 123456 and Aadhaar 1234 5678 9012. Contact jane@example.com at 555-123-4567."
        )
        self.assertNotIn("123456", safe_text)
        self.assertNotIn("1234 5678 9012", safe_text)
        self.assertNotIn("jane@example.com", safe_text)
        self.assertNotIn("555-123-4567", safe_text)

    def test_bare_keyword_mentions_do_not_count_as_requests(self):
        result = analyze_job_offer(
            "The safety guide says never share an OTP, never pay a registration fee, and do not install AnyDesk."
        )
        categories = {item["category"] for item in result["indicators"]}
        self.assertNotIn("payment_request", categories)
        self.assertNotIn("sensitive_information", categories)
        self.assertNotIn("software_installation", categories)


if __name__ == "__main__":
    unittest.main()