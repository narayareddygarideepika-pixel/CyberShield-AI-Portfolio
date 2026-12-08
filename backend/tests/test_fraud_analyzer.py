import unittest

from app.services.fraud_analyzer import analyze_fraud_message


class FraudAnalyzerTests(unittest.TestCase):
    def test_normal_recruitment_message_has_low_risk(self):
        result = analyze_fraud_message(
            "Thank you for applying for the Software Engineering Intern position. "
            "Our company recruitment team will review your application. No payment is required to apply."
        )
        self.assertEqual(result["risk_level"], "low")
        self.assertNotIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_recruitment_fee_request_is_detected_with_evidence(self):
        result = analyze_fraud_message("Pay a registration fee before your interview.")
        item = next(item for item in result["indicators"] if item["category"] == "payment_request")
        self.assertTrue(item["evidence"])

    def test_prize_claim_processing_fee_is_detected(self):
        result = analyze_fraud_message(
            "Congratulations! You won a prize. Pay a processing fee to claim your reward."
        )
        self.assertIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_reward_release_advance_payment_is_detected(self):
        result = analyze_fraud_message(
            "Your cash reward is approved. Send an advance payment to release the prize."
        )
        self.assertIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_transfer_amount_to_claim_winnings_is_detected(self):
        result = analyze_fraud_message("Transfer the amount to claim your winnings.")
        self.assertIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_negated_transfer_amount_to_claim_prize_is_not_detected(self):
        result = analyze_fraud_message("We never ask you to transfer an amount to claim a prize.")
        self.assertNotIn("payment_request", {item["category"] for item in result["indicators"]})

    def test_gift_card_and_crypto_payment_methods_are_detected(self):
        result = analyze_fraud_message("Buy gift cards to pay the onboarding charge, or transfer bitcoin to confirm placement.")
        categories = {item["category"] for item in result["indicators"]}
        self.assertIn("suspicious_payment_method", categories)
        self.assertIn("payment_request", categories)

    def test_guaranteed_employment_claim_is_detected(self):
        result = analyze_fraud_message("We guarantee employment and selection without an interview.")
        self.assertIn("guaranteed_employment", {item["category"] for item in result["indicators"]})

    def test_high_income_combined_with_no_experience_is_detected(self):
        result = analyze_fraud_message("Earn ₹80,000 per month with no experience required.")
        self.assertIn("unrealistic_income", {item["category"] for item in result["indicators"]})

    def test_urgency_pressure_is_detected(self):
        result = analyze_fraud_message("Today only, pay now or your selection expires.")
        self.assertIn("urgency_pressure", {item["category"] for item in result["indicators"]})

    def test_payment_deadline_today_is_detected_as_pressure(self):
        result = analyze_fraud_message("Pay a registration fee today to keep your application active.")
        self.assertIn("urgency_pressure", {item["category"] for item in result["indicators"]})

    def test_sensitive_credential_requests_are_detected_and_redacted(self):
        result = analyze_fraud_message("Send your OTP: 123456 and UPI PIN: 4321 immediately.")
        self.assertIn("sensitive_information", {item["category"] for item in result["indicators"]})
        self.assertNotIn("123456", str(result))
        self.assertNotIn("4321", str(result))

    def test_identity_document_request_is_cautiously_explained(self):
        result = analyze_fraud_message("Upload your Aadhaar and PAN for onboarding.")
        item = next(item for item in result["indicators"] if item["category"] == "sensitive_information")
        self.assertIn("verify", item["explanation"].lower())
        self.assertNotIn("scammer", item["explanation"].lower())

    def test_informal_exclusive_channel_is_detected(self):
        result = analyze_fraud_message("Contact us only through WhatsApp for your interview.")
        self.assertIn("informal_channel", {item["category"] for item in result["indicators"]})

    def test_unknown_remote_access_request_is_detected(self):
        result = analyze_fraud_message("Install AnyDesk and grant remote access to complete your interview.")
        self.assertIn("software_or_remote_access", {item["category"] for item in result["indicators"]})

    def test_structurally_suspicious_link_is_detected_without_fetching(self):
        result = analyze_fraud_message("Apply here at http://bit.ly/apply-now")
        self.assertIn("suspicious_link", {item["category"] for item in result["indicators"]})

    def test_multiple_indicators_use_cautious_language(self):
        result = analyze_fraud_message(
            "Pay a registration fee today. Guaranteed job. Send your OTP: 987654. Install AnyDesk."
        )
        self.assertGreaterEqual(result["risk_score"], 50)
        self.assertNotIn("scam", result["summary"].lower())

    def test_duplicate_evidence_does_not_increase_category_score(self):
        phrase = "Pay a registration fee before your interview."
        single = analyze_fraud_message(phrase)
        repeated = analyze_fraud_message(f"{phrase} {phrase}")
        self.assertEqual(single["risk_score"], repeated["risk_score"])

    def test_negated_safety_statement_does_not_trigger_request(self):
        result = analyze_fraud_message("We never ask for OTPs and do not require registration fees.")
        categories = {item["category"] for item in result["indicators"]}
        self.assertNotIn("sensitive_information", categories)
        self.assertNotIn("payment_request", categories)


if __name__ == "__main__":
    unittest.main()