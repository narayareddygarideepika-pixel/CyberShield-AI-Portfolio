import io
from functools import lru_cache
from pathlib import PurePosixPath

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings

MAX_IMAGE_DIMENSION = 4096
MAX_IMAGE_PIXELS = 16_000_000
SUPPORTED_FORMATS = {"PNG", "JPEG", "WEBP"}
EXPECTED_LABELS = {"REAL", "FAKE"}
MODEL_LIMITATION = (
    "This estimate uses a model trained on CIFAKE-era data and may not generalize to newer image generators, "
    "edits, screenshots, or all photographic styles. It is not proof of authenticity."
)


class InvalidImage(ValueError):
    pass


class ImageModelUnavailable(RuntimeError):
    pass


def load_valid_image(filename: str, content: bytes) -> Image.Image:
    extension = PurePosixPath(filename).suffix.lower()
    allowed_extensions = {".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG", ".webp": "WEBP"}
    expected_format = allowed_extensions.get(extension)
    if expected_format is None:
        raise InvalidImage("Upload a PNG, JPEG, or WebP image.")
    if not content:
        raise InvalidImage("The selected image is empty.")

    try:
        with Image.open(io.BytesIO(content)) as opened:
            if opened.format != expected_format:
                raise InvalidImage("The image contents do not match the file extension.")
            width, height = opened.size
            if width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION or width * height > MAX_IMAGE_PIXELS:
                raise InvalidImage("Image dimensions exceed the supported 4096-pixel or 16-megapixel limit.")
            opened.verify()
        with Image.open(io.BytesIO(content)) as opened:
            opened.load()
            return ImageOps.exif_transpose(opened).convert("RGB")
    except InvalidImage:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as error:
        raise InvalidImage("This image could not be decoded. Choose a valid PNG, JPEG, or WebP image.") from error


@lru_cache(maxsize=1)
def _load_detector():
    if not settings.ai_image_detector_enabled:
        raise ImageModelUnavailable("AI image detection is disabled.")
    try:
        import torch
        from transformers import AutoImageProcessor, AutoModelForImageClassification

        processor = AutoImageProcessor.from_pretrained(
            settings.ai_image_detector_model,
            revision=settings.ai_image_detector_revision,
            backend="pil",
        )
        model = AutoModelForImageClassification.from_pretrained(
            settings.ai_image_detector_model,
            revision=settings.ai_image_detector_revision,
            use_safetensors=True,
        )
        model.to("cpu")
        model.eval()
        label_map = {str(label).upper() for label in model.config.id2label.values()}
        if not EXPECTED_LABELS.issubset(label_map):
            raise ImageModelUnavailable("The configured image model has an unsupported label mapping.")
        return torch, processor, model
    except ImageModelUnavailable:
        raise
    except Exception as error:
        raise ImageModelUnavailable("The AI image model could not be loaded.") from error


def predict_image(image: Image.Image, filename: str) -> dict:
    torch, processor, model = _load_detector()
    try:
        inputs = processor(images=image, return_tensors="pt")
        with torch.inference_mode():
            logits = model(**inputs).logits[0]
            probabilities = torch.softmax(logits, dim=-1).tolist()
    except Exception as error:
        raise ImageModelUnavailable("The image could not be processed by the AI model.") from error

    scores = {str(model.config.id2label[index]).upper(): float(probabilities[index]) for index in range(len(probabilities))}
    if not EXPECTED_LABELS.issubset(scores):
        raise ImageModelUnavailable("The configured image model returned unsupported classes.")
    ai_score = scores["FAKE"]
    real_score = scores["REAL"]
    prediction = "AI-generated" if ai_score >= real_score else "Real"
    confidence_estimate = max(ai_score, real_score)
    return {
        "filename": filename,
        "prediction": prediction,
        "prediction_scores": {"ai_generated": ai_score, "real": real_score},
        "confidence_estimate": confidence_estimate,
        "detector_id": settings.ai_image_detector_model,
        "detector_revision": settings.ai_image_detector_revision,
        "explanation": "Scores are the model's softmax outputs; they are not calibrated probabilities of authenticity.",
        "limitation": MODEL_LIMITATION,
    }