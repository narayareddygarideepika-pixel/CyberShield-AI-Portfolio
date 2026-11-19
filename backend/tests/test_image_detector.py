import io
import unittest
import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.services.image_detector import InvalidImage, load_valid_image


def make_png(size: tuple[int, int] = (32, 32)) -> bytes:
    image = Image.new("RGB", size, "#6aaacc")
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


class ImageDetectorValidationTests(unittest.TestCase):
    def test_accepts_valid_png_and_exif_orients_to_rgb(self):
        image = load_valid_image("sample.png", make_png())
        self.assertEqual(image.mode, "RGB")
        self.assertEqual(image.size, (32, 32))

    def test_rejects_empty_unsupported_malformed_mismatched_and_oversized_images(self):
        for filename, content in (("empty.png", b""), ("bad.gif", b"GIF89a"), ("bad.png", b"not an image"), ("bad.jpg", make_png())):
            with self.subTest(filename=filename), self.assertRaises(InvalidImage):
                load_valid_image(filename, content)
        with self.assertRaises(InvalidImage):
            load_valid_image("large.png", make_png((4097, 1)))


class ImageDetectionApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        password = "StrongPass123!"
        self.email = f"image-{uuid.uuid4().hex[:8]}@example.com"
        self.client.post("/api/auth/register", json={"name": "Image Test", "email": self.email, "password": password})
        token = self.client.post("/api/auth/login", json={"email": self.email, "password": password}).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {token}"}

    @patch("app.api.image_detection.predict_image")
    def test_image_api_requires_auth_validates_upload_and_returns_estimate(self, predict):
        endpoint = "/api/image-detection/analyze"
        predict.return_value = {
            "filename": "sample.png",
            "prediction": "Real",
            "prediction_scores": {"ai_generated": 0.12, "real": 0.88},
            "confidence_estimate": 0.88,
            "detector_id": "test-model",
            "detector_revision": "test-revision",
            "explanation": "Model score only.",
            "limitation": "May be wrong.",
        }
        self.assertEqual(self.client.post(endpoint, content=make_png(), headers={"X-File-Name": "sample.png"}).status_code, 401)
        self.assertEqual(self.client.post(endpoint, content=b"", headers={**self.headers, "X-File-Name": "sample.png"}).status_code, 422)
        self.assertEqual(self.client.post(endpoint, content=b"GIF89a", headers={**self.headers, "X-File-Name": "sample.gif"}).status_code, 422)
        self.assertEqual(
            self.client.post(endpoint, content=b"x" * (5 * 1024 * 1024 + 1), headers={**self.headers, "X-File-Name": "large.png"}).status_code,
            413,
        )
        response = self.client.post(endpoint, content=make_png(), headers={**self.headers, "X-File-Name": "sample.png"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["prediction_scores"], {"ai_generated": 0.12, "real": 0.88})
        self.assertEqual(self.client.get("/api/files", headers=self.headers).json(), [])
        predict.assert_called_once()


if __name__ == "__main__":
    unittest.main()