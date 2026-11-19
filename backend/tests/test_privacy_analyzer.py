import io
import unittest
import uuid

from docx import Document
from fastapi.testclient import TestClient

from app.main import app
from app.services.privacy_analyzer import InvalidResumeFile, analyze_resume_privacy


def make_pdf(text: str) -> bytes:
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("ascii")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length " + str(len(stream)).encode("ascii") + b" >>\nstream\n" + stream + b"\nendstream",
    ]
    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f"{index} 0 obj\n".encode("ascii") + obj + b"\nendobj\n")
    xref_offset = len(output)
    output.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    output.extend(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF".encode("ascii"))
    return bytes(output)


def make_docx(text: str) -> bytes:
    document = Document()
    document.add_paragraph(text)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


class ResumePrivacyAnalyzerTests(unittest.TestCase):
    def test_extracts_and_highlights_email_phone_address_and_ssn_from_pdf(self):
        result = analyze_resume_privacy(
            "candidate.pdf",
            make_pdf("Contact jane@example.com at 206-555-0188. Address: 42 Pine Road. SSN: 123-45-6789."),
        )
        categories = {finding["category"] for finding in result["findings"]}
        self.assertEqual(result["file_type"], "PDF")
        self.assertEqual(result["page_count"], 1)
        self.assertTrue({"email", "phone", "address", "government_id"}.issubset(categories))
        self.assertTrue(all(finding["excerpt"][finding["match_start"]:finding["match_end"]] for finding in result["findings"]))
        self.assertTrue(any("government ID" in suggestion for suggestion in result["suggestions"]))

    def test_extracts_aadhaar_and_dob_from_docx(self):
        result = analyze_resume_privacy(
            "candidate.docx",
            make_docx("DOB: 01/02/1990. Aadhaar: 1234 5678 9012."),
        )
        categories = {finding["category"] for finding in result["findings"]}
        self.assertEqual(result["file_type"], "DOCX")
        self.assertIn("government_id", categories)
        self.assertIn("date_of_birth", categories)

    def test_invalid_and_empty_documents_are_rejected(self):
        with self.assertRaises(InvalidResumeFile):
            analyze_resume_privacy("resume.exe", b"anything")
        with self.assertRaises(InvalidResumeFile):
            analyze_resume_privacy("resume.pdf", b"%PDF-1.4\ninvalid")
        with self.assertRaises(InvalidResumeFile):
            analyze_resume_privacy("resume.pdf", make_pdf("   "))


class ResumePrivacyApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.password = "StrongPass123!"
        self.email = f"privacy-{uuid.uuid4().hex[:8]}@example.com"
        self.client.post("/api/auth/register", json={"name": "Privacy Test", "email": self.email, "password": self.password})
        self.token = self.client.post("/api/auth/login", json={"email": self.email, "password": self.password}).json()["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    def test_resume_privacy_upload_is_authenticated_validated_and_not_persisted(self):
        endpoint = "/api/privacy-checks/analyze"
        pdf = make_pdf("Email jane@example.com. Phone 206-555-0188.")
        self.assertEqual(self.client.post(endpoint, content=pdf, headers={"X-File-Name": "resume.pdf"}).status_code, 401)
        self.assertEqual(self.client.post(endpoint, content=b"", headers={**self.headers, "X-File-Name": "resume.pdf"}).status_code, 422)
        self.assertEqual(self.client.post(endpoint, content=b"bad", headers={**self.headers, "X-File-Name": "resume.txt"}).status_code, 422)
        self.assertEqual(self.client.post(endpoint, content=b"bad", headers={**self.headers, "X-File-Name": "resume.pdf"}).status_code, 422)
        self.assertEqual(
            self.client.post(endpoint, content=b"x" * (5 * 1024 * 1024 + 1), headers={**self.headers, "X-File-Name": "resume.pdf"}).status_code,
            413,
        )

        pdf_result = self.client.post(endpoint, content=pdf, headers={**self.headers, "X-File-Name": "resume.pdf"})
        docx_result = self.client.post(
            endpoint,
            content=make_docx("Reach me at jane@example.com. DOB: 01/02/1990."),
            headers={**self.headers, "X-File-Name": "resume.docx"},
        )
        self.assertEqual(pdf_result.status_code, 200)
        self.assertEqual(docx_result.status_code, 200)
        self.assertIn("email", {finding["category"] for finding in pdf_result.json()["findings"]})
        self.assertIn("date_of_birth", {finding["category"] for finding in docx_result.json()["findings"]})
        self.assertEqual(self.client.get("/api/files", headers=self.headers).json(), [])


if __name__ == "__main__":
    unittest.main()