"""Text analysis endpoint (language detection, sensitive-domain check, stats)."""

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.services.text_utils import (
    detect_language,
    detect_sensitive_domain,
    extract_numbers,
    strip_diacritics,
)

router = APIRouter(prefix="/text", tags=["text"])


class TextAnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=50_000)


@router.post("/analyze")
def analyze_text(payload: TextAnalyzeRequest) -> dict:
    language = detect_language(payload.text)
    sensitive_domain = detect_sensitive_domain(payload.text)
    words = [w for w in payload.text.split() if w.strip()]
    return {
        "language": language,
        "direction": "rtl" if language == "ar" else "ltr",
        "word_count": len(words),
        "char_count": len(payload.text),
        "plain_text": strip_diacritics(payload.text),
        "numbers": extract_numbers(payload.text),
        "sensitive_domain": sensitive_domain,
    }
