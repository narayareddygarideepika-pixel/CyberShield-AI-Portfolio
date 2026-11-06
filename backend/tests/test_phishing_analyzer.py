import unittest

from app.services.phishing_analyzer import InvalidURL, analyze_url


class PhishingAnalyzerTests(unittest.TestCase):
    def categories(self, value: str) -> set[str]:
        return {item["category"] for item in analyze_url(value)["indicators"]}

    def test_normal_https_url(self):
        result = analyze_url("https://careers.example.org/jobs/software")
        self.assertEqual(result["risk_level"], "low")
        self.assertEqual(result["indicators"], [])

    def test_http_transport_is_a_weak_indicator_not_a_verdict(self):
        result = analyze_url("http://careers.example.org/jobs")
        self.assertIn("insecure_transport", self.categories("http://careers.example.org/jobs"))
        self.assertEqual(result["risk_level"], "low")
        self.assertNotIn("malicious", result["summary"].lower())

    def test_ip_address_hostname_is_detected(self):
        self.assertIn("ip_hostname", self.categories("https://203.0.113.10/login"))

    def test_punycode_domain_is_detected(self):
        self.assertIn("punycode_domain", self.categories("https://xn--pple-43d.com/account"))

    def test_shortened_url_is_detected(self):
        self.assertIn("url_shortener", self.categories("https://bit.ly/student-role"))

    def test_excessive_subdomains_are_detected(self):
        self.assertIn("excessive_subdomains", self.categories("https://a.b.c.jobs.example.org/opening"))

    def test_unusual_port_is_detected(self):
        self.assertIn("unusual_port", self.categories("https://careers.example.org:8447/jobs"))

    def test_userinfo_at_symbol_is_detected_and_removed_from_saved_url(self):
        result = analyze_url("https://student:private@careers.example.org/login")
        self.assertIn("userinfo", {item["category"] for item in result["indicators"]})
        self.assertNotIn("student", result["url"])
        self.assertNotIn("private", result["url"])

    def test_encoded_components_are_detected(self):
        self.assertIn("encoded_components", self.categories("https://example.org/%2Flogin%2Fverify%2Faccount"))

    def test_long_url_is_detected(self):
        value = "https://careers.example.org/" + "a" * 520
        self.assertIn("long_url", self.categories(value))

    def test_suspicious_query_names_are_reported_without_values(self):
        result = analyze_url("https://careers.example.org/login?redirect=https%3A%2F%2Fevil.example&token=abc123")
        self.assertIn("suspicious_query", {item["category"] for item in result["indicators"]})
        self.assertIn("token=%5Bredacted%5D", result["url"])
        self.assertNotIn("abc123", result["url"])
        self.assertNotIn("abc123", str(result["evidence"]))

    def test_normal_login_path_is_not_alone_a_phishing_verdict(self):
        result = analyze_url("https://accounts.example.org/login")
        self.assertEqual(result["risk_level"], "low")
        self.assertIn("sensitive_path", {item["category"] for item in result["indicators"]})

    def test_normal_hyphenated_domain_is_not_flagged(self):
        result = analyze_url("https://student-career-services.example.org/openings")
        self.assertNotIn("suspicious_hyphenation", {item["category"] for item in result["indicators"]})

    def test_possible_lookalike_domain_is_detected(self):
        self.assertIn("lookalike_domain", self.categories("https://paypa1.com/login"))

    def test_multiple_indicators_raise_risk_with_cautious_language(self):
        result = analyze_url("http://paypa1.com:8447/%2Fverify%2Faccount?redirect=https%3A%2F%2Fevil.example&token=abc123")
        self.assertGreaterEqual(result["risk_score"], 50)
        self.assertIn(result["risk_level"], {"high", "critical"})
        self.assertNotIn("definitely malicious", result["summary"].lower())

    def test_invalid_and_unsupported_protocols_are_rejected(self):
        for value in ("", "not a url", "javascript:alert(1)", "ftp://example.org/file", "https://"):
            with self.subTest(value=value), self.assertRaises(InvalidURL):
                analyze_url(value)


if __name__ == "__main__":
    unittest.main()