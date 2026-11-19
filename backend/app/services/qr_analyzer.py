import io
import re
from pathlib import PurePosixPath

import zxingcpp
from PIL import Image, UnidentifiedImageError

from app.services.phishing_analyzer import InvalidURL, analyze_url

MAX_IMAGE_DIMENSION = 4096
MAX_IMAGE_PIXELS = 16_000_000
MAX_DECODED_CODES = 10
MAX_QR_CONTENT_LENGTH = 4096
URL_PATTERN = re.compile(
    r"(?i)(?<![@\w])(?:https?://)?(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?"
    r"(?:\.[a-z0-9-]+)+(?:/[^\s<>\"']*)?"
)
UNSUPPORTED_SCHEME_PATTERN = re.compile(r"(?i)\b(javascript|data|file|ftp):[^\s<>\"']*")
TRAILING_URL_PUNCTUATION = ".,;:!?)]}"


class InvalidQRImage(ValueError):
    pass


def _analyze_content(content: str) -> dict:
    bounded_content = content[:MAX_QR_CONTENT_LENGTH]
    unsupported_schemes = [
        {"url": match.group(0).rstrip(TRAILING_URL_PUNCTUATION), "scheme": match.group(1).lower()}
        for match in UNSUPPORTED_SCHEME_PATTERN.finditer(bounded_content)
    ]
    candidates = []
    for match in URL_PATTERN.finditer(bounded_content):
        candidate = match.group(0).rstrip(TRAILING_URL_PUNCTUATION)
        if candidate and candidate not in candidates:
            candidates.append(candidate)

    urls = []
    safe_content = bounded_content
    for candidate in candidates[:10]:
        try:
            analysis = analyze_url(candidate)
        except InvalidURL:
            continue
        safe_content = safe_content.replace(candidate, analysis["url"], 1)
        urls.append({
            "url": analysis["url"],
            "risk_level": analysis["risk_level"],
            "risk_score": analysis["risk_score"],
            "indicators": analysis["indicators"],
            "summary": analysis["summary"],
        })

    warnings = ["Never open a QR destination until you have independently verified it."]
    if unsupported_schemes:
        warnings.append("The QR content contains a non-HTTP destination scheme. Do not execute or open it.")
    for url_result in urls:
        if url_result["risk_level"] in {"medium", "high", "critical"}:
            warnings.append("The URL has structural phishing indicators. Do not visit it unless independently verified.")
            break

    return {
        "content": safe_content,
        "content_type": "url" if urls or unsupported_schemes else "text",
        "urls": urls,
        "warnings": list(dict.fromkeys(warnings)),
    }


def analyze_qr_image(filename: str, content: bytes) -> dict:
    extension = PurePosixPath(filename).suffix.lower()
    if extension not in {".png", ".jpg", ".jpeg"}:
        raise InvalidQRImage("Upload a PNG or JPEG QR image.")
    if not content:
        raise InvalidQRImage("The selected image is empty.")

    try:
        with Image.open(io.BytesIO(content)) as opened:
            image_type = opened.format
            width, height = opened.size
            if image_type not in {"PNG", "JPEG"}:
                raise InvalidQRImage("Upload a valid PNG or JPEG image.")
            expected_type = "PNG" if extension == ".png" else "JPEG"
            if image_type != expected_type:
                raise InvalidQRImage("The image contents do not match the file extension.")
            if width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION or width * height > MAX_IMAGE_PIXELS:
                raise InvalidQRImage("Image dimensions exceed the supported limit of 4096 pixels per side.")
            opened.load()
            image = opened.convert("RGB")
    except InvalidQRImage:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as error:
        raise InvalidQRImage("This image could not be decoded. Choose a valid PNG or JPEG file.") from error

    try:
        decoded = zxingcpp.read_barcodes(image, formats=zxingcpp.BarcodeFormat.QRCode)
    except Exception as error:
        raise InvalidQRImage("The QR image could not be decoded.") from error
    if not decoded:
        raise InvalidQRImage("No readable QR code was found in this image.")

    codes = [_analyze_content(barcode.text) for barcode in decoded[:MAX_DECODED_CODES] if barcode.text]
    if not codes:
        raise InvalidQRImage("The QR code did not contain readable text.")

    return {
        "filename": filename,
        "image_type": image_type,
        "image_width": width,
        "image_height": height,
        "codes": codes,
        "message": "QR contents were decoded and analyzed as text only. No destination was opened or fetched.",
    }