import io
import re
import zipfile
from pathlib import PurePosixPath

from docx import Document
from pypdf import PdfReader

MAX_PDF_PAGES = 50
MAX_UNCOMPRESSED_DOCX_SIZE = 25 * 1024 * 1024
MAX_EXTRACTED_CHARACTERS = 300_000
MAX_FINDINGS = 100

EMAIL_PATTERN = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
SSN_PATTERN = re.compile(r"\b\d{3}[- ]\d{2}[- ]\d{4}\b")
AADHAAR_PATTERN = re.compile(r"\b\d{4}[ -]\d{4}[ -]\d{4}\b")
DOB_PATTERN = re.compile(r"\b(?:date of birth|dob)\s*[:\-]?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b", re.IGNORECASE)
PHONE_PATTERN = re.compile(r"(?<![\w@])(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}(?!\w)")
ADDRESS_PATTERN = re.compile(
    r"\b\d{1,6}\s+[A-Z0-9.'-]+(?:\s+[A-Z0-9.'-]+){0,4}\s+"
    r"(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct|way)\b",
    re.IGNORECASE,
)


class InvalidResumeFile(ValueError):
    pass


def _extract_pdf_text(content: bytes) -> tuple[str, int]:
    try:
        reader = PdfReader(io.BytesIO(content), strict=True)
        if reader.is_encrypted:
            raise InvalidResumeFile("Password-protected PDFs are not supported.")
        if len(reader.pages) > MAX_PDF_PAGES:
            raise InvalidResumeFile(f"PDFs are limited to {MAX_PDF_PAGES} pages.")
        pages = [page.extract_text() or "" for page in reader.pages]
    except InvalidResumeFile:
        raise
    except Exception as error:
        raise InvalidResumeFile("This PDF could not be read. Check that it is a valid, unencrypted PDF.") from error
    return "\n".join(pages), len(pages)


def _extract_docx_text(content: bytes) -> tuple[str, int]:
    try:
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            entries = archive.infolist()
            total_uncompressed = sum(entry.file_size for entry in entries)
            if total_uncompressed > MAX_UNCOMPRESSED_DOCX_SIZE:
                raise InvalidResumeFile("This DOCX expands beyond the supported size limit.")
            if "[Content_Types].xml" not in archive.namelist() or "word/document.xml" not in archive.namelist():
                raise InvalidResumeFile("The file is not a valid DOCX document.")
        document = Document(io.BytesIO(content))
        parts = [paragraph.text for paragraph in document.paragraphs]
        for table in document.tables:
            parts.extend(cell.text for row in table.rows for cell in row.cells)
        for section in document.sections:
            parts.extend(paragraph.text for paragraph in section.header.paragraphs)
            parts.extend(paragraph.text for paragraph in section.footer.paragraphs)
    except InvalidResumeFile:
        raise
    except Exception as error:
        raise InvalidResumeFile("This DOCX could not be read. Check that it is a valid document.") from error
    return "\n".join(parts), 1


def _find_matches(text: str) -> list[tuple[int, int, str, str]]:
    patterns = [
        ("government_id", "Possible government ID number", SSN_PATTERN, 0),
        ("government_id", "Possible Aadhaar number", AADHAAR_PATTERN, 0),
        ("date_of_birth", "Date of birth", DOB_PATTERN, 1),
        ("email", "Email address", EMAIL_PATTERN, 0),
        ("address", "Street address", ADDRESS_PATTERN, 0),
        ("phone", "Phone number", PHONE_PATTERN, 0),
    ]
    matches: list[tuple[int, int, str, str]] = []
    for category, label, pattern, group in patterns:
        for match in pattern.finditer(text):
            start, end = match.span(group)
            if not any(start < known_end and end > known_start for known_start, known_end, _, _ in matches):
                matches.append((start, end, category, label))
    return sorted(matches, key=lambda match: match[0])[:MAX_FINDINGS]


def _finding_excerpt(text: str, start: int, end: int) -> dict:
    excerpt_start = max(0, start - 45)
    excerpt_end = min(len(text), end + 45)
    return {
        "excerpt": text[excerpt_start:excerpt_end],
        "match_start": start - excerpt_start,
        "match_end": end - excerpt_start,
    }


def analyze_resume_privacy(filename: str, content: bytes) -> dict:
    extension = PurePosixPath(filename).suffix.lower()
    if extension == ".pdf":
        if not content.startswith(b"%PDF-"):
            raise InvalidResumeFile("The file contents do not match a PDF document.")
        text, page_count = _extract_pdf_text(content)
        file_type = "PDF"
    elif extension == ".docx":
        if not content.startswith(b"PK\x03\x04"):
            raise InvalidResumeFile("The file contents do not match a DOCX document.")
        text, page_count = _extract_docx_text(content)
        file_type = "DOCX"
    else:
        raise InvalidResumeFile("Upload a PDF or DOCX resume.")

    if len(text) > MAX_EXTRACTED_CHARACTERS:
        raise InvalidResumeFile("The extracted text exceeds the supported analysis size.")
    if not text.strip():
        raise InvalidResumeFile("No selectable text was found. Scanned or image-only resumes are not supported.")

    findings = []
    for start, end, category, label in _find_matches(text):
        findings.append({"category": category, "label": label, **_finding_excerpt(text, start, end)})

    categories = {finding["category"] for finding in findings}
    suggestions = [
        "Share a redacted copy when a recipient does not need your direct contact details.",
        "Review every finding before sharing; automated pattern checks can miss context or produce false positives.",
    ]
    if "government_id" in categories:
        suggestions.append("Remove government ID numbers unless the recipient has a verified, necessary reason to receive them.")
    if "date_of_birth" in categories:
        suggestions.append("Remove your full date of birth when it is not required for the application.")
    if "address" in categories:
        suggestions.append("Consider using a city or region instead of a full street address on public copies.")
    if not categories:
        suggestions.insert(0, "No matching personal-information patterns were found; this is not a guarantee that the document contains no sensitive information.")

    return {
        "filename": filename,
        "file_type": file_type,
        "page_count": page_count,
        "characters_scanned": len(text),
        "findings": findings,
        "suggestions": suggestions,
    }