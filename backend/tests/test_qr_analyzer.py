import io
import unittest
import uuid

import zxingcpp
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.services.qr_analyzer import InvalidQRImage, analyze_qr_image


def make_qr_image(content: str, image_format: str = "PNG") -> bytes:
    barcode = zxingcpp.create_barcode(content, zxingcpp.BarcodeFormat.QRCode)
    qr_image = zxingcpp.write_barcode_to_image(barcode, scale=8)
    source = Image.frombytes("L", (qr_image.shape[1], qr_image.shape[0]), memoryview(qr_image).tobytes())
    buffer = io.BytesIO()
    source.save(buffer, format=image_format)
    return buffer.getvalue()


class QRAnalyzerTests(unittest.TestCase):
    def test_decodes_qr_and_reuses_url_phishing_analysis(self):
        result = analyze_qr_image("offer.png", make_qr_image("http://paypa1.example/login?token=phase151secret"))
        self.assertEqual(result["image_type"], "PNG")
        self.assertEqual(len(result["codes"]), 1)
        code = result["codes"][0]
        self.assertEqual(code["content_type"], "url")
        self.assertIn("paypa1.example", code["urls"][0]["url"])
        self.assertNotIn("phase151secret", code["urls"][0]["url"])
        self.assertNotIn("phase151secret", code["content"])
        self.assertTrue(code["urls"][0]["indicators"])
        self.assertTrue(any("Do not visit" in warning for warning in code["warnings"]))
        self.assertIn("No destination was opened", result["message"])

    def test_decodes_plain_text_and_warns_for_non_http_schemes(self):
        text_result = analyze_qr_image("text.png", make_qr_image("WIFI:T:WPA;S:Guest;P:passphrase;;"))
        unsafe_result = analyze_qr_image("unsafe.png", make_qr_image("javascript:alert(1)"))
        self.assertEqual(text_result["codes"][0]["content_type"], "text")
        self.assertEqual(unsafe_result["codes"][0]["content_type"], "url")
        self.assertTrue(any("non-HTTP" in warning for warning in unsafe_result["codes"][0]["warnings"]))
        self.assertEqual(unsafe_result["codes"][0]["urls"], [])

    def test_decodes_jpeg_qr_image(self):
        result = analyze_qr_image("qr.jpeg", make_qr_image("https://careers.example.org/jobs", image_format="JPEG"))
        self.assertEqual(result["image_type"], "JPEG")
        self.assertEqual(result["codes"][0]["urls"][0]["risk_level"], "low")

    def test_rejects_mismatched_extensions_invalid_images_and_oversized_dimensions(self):
        with self.assertRaises(InvalidQRImage):
            analyze_qr_image("qr.gif", make_qr_image("https://example.org"))
        with self.assertRaises(InvalidQRImage):
            analyze_qr_image("qr.png", b"not an image")
        large = Image.new("RGB", (4097, 1), "white")
        buffer = io.BytesIO()
        large.save(buffer, format="PNG")
        with self.assertRaises(InvalidQRImage):
            analyze_qr_image("large.png", buffer.getvalue())
        with self.assertRaises(InvalidQRImage):
            analyze_qr_image("qr.jpg", make_qr_image("https://example.org"))


class QRAnalyzerApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.password = "StrongPass123!"
        self.email = f"qr-{uuid.uuid4().hex[:8]}@example.com"
        self.client.post("/api/auth/register", json={"name": "QR Test", "email": self.email, "password": self.password})
        self.token = self.client.post("/api/auth/login", json={"email": self.email, "password": self.password}).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    def test_qr_api_requires_auth_and_rejects_empty_or_oversized_images(self):
        endpoint = "/api/qr/analyze"
        self.assertEqual(self.client.post(endpoint, content=b"x", headers={"X-File-Name": "qr.png"}).status_code, 401)
        self.assertEqual(self.client.post(endpoint, content=b"", headers={**self.headers, "X-File-Name": "qr.png"}).status_code, 422)
        self.assertEqual(
            self.client.post(endpoint, content=b"x" * (5 * 1024 * 1024 + 1), headers={**self.headers, "X-File-Name": "qr.png"}).status_code,
            413,
        )
        valid = self.client.post(endpoint, content=make_qr_image("https://example.org"), headers={**self.headers, "X-File-Name": "qr.png"})
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(self.client.get("/api/files", headers=self.headers).json(), [])


if __name__ == "__main__":
    unittest.main()