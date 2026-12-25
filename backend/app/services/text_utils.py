"""Pure text processing utilities for Arabic and English reading support."""

from __future__ import annotations

import re
from typing import Dict, List, Literal, Optional, Tuple

LanguageCode = Literal["ar", "en", "mixed", "unknown"]
SensitiveDomain = Literal["medical", "legal", "financial"]

# Arabic diacritics (tashkeel): fathatan..sukun + superscript alef
ARABIC_DIACRITICS_RE = re.compile(r"[\u064B-\u0652\u0670]")
TATWEEL_RE = re.compile(r"\u0640")
WORD_RE = re.compile(r"[^\W\d_]+", re.UNICODE)
ARABIC_CHAR_RE = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]")
LATIN_CHAR_RE = re.compile(r"[A-Za-z]")
NUMBER_RE = re.compile(r"[\d\u0660-\u0669\u06F0-\u06F9]+(?:[.,][\d\u0660-\u0669\u06F0-\u06F9]+)?")

ARABIC_DIGIT_TRANS = str.maketrans(
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹",
    "01234567890123456789",
)

SENSITIVE_KEYWORDS: Dict[SensitiveDomain, Tuple[Tuple[str, ...], Tuple[str, ...]]] = {
    "medical": (
        (
            "dosage",
            "prescription",
            "diagnosis",
            "symptom",
            "medication",
            "insulin",
            "surgery",
            "clinical",
            "mg",
            "tablet",
        ),
        (
            "جرعة",
            "وصفة طبية",
            "تشخيص",
            "دواء",
            "علاج",
            "أعراض",
            "جراحة",
            "طبيب",
            "مضاد حيوي",
        ),
    ),
    "legal": (
        (
            "contract",
            "liability",
            "hereby",
            "clause",
            "indemnify",
            "plaintiff",
            "defendant",
            "statute",
            "agreement",
            "obligation",
        ),
        (
            "عقد",
            "التزام",
            "قانوني",
            "بند",
            "محكمة",
            "دعوى",
            "توقيع",
            "مسؤولية قانونية",
            "إقرار",
        ),
    ),
    "financial": (
        (
            "interest rate",
            "mortgage",
            "loan",
            "collateral",
            "tax",
            "penalty",
            "invoice",
            "bankruptcy",
            "credit",
        ),
        (
            "قرض",
            "فائدة",
            "ضريبة",
            "غرامة",
            "فاتورة",
            "رهن",
            "حساب بنكي",
            "مستحقات",
        ),
    ),
}


def strip_diacritics(text: str) -> str:
    """Remove Arabic tashkeel diacritic marks from text."""
    return ARABIC_DIACRITICS_RE.sub("", text)


def detect_language(text: str) -> LanguageCode:
    """Detect language by counting Arabic-script vs Latin-script words."""
    arabic_words = 0
    latin_words = 0

    for word in WORD_RE.findall(text):
        has_ar = bool(ARABIC_CHAR_RE.search(word))
        has_lat = bool(LATIN_CHAR_RE.search(word))
        if has_ar and not has_lat:
            arabic_words += 1
        elif has_lat and not has_ar:
            latin_words += 1

    total = arabic_words + latin_words
    if total == 0:
        return "unknown"
    if arabic_words > 0 and latin_words > 0:
        ar_ratio = arabic_words / total
        if 0.25 <= ar_ratio <= 0.75:
            return "mixed"
    return "ar" if arabic_words >= latin_words else "en"


def build_offset_map(diacritized: str, plain: str) -> List[int]:
    """Map every character index in diacritized text to its index in plain text.

    Raises ValueError if the two strings differ in anything other than Arabic
    tashkeel marks, preventing silent word-highlighting drift.
    """
    if strip_diacritics(diacritized) != plain:
        raise ValueError("Diacritized text differs from plain text in base characters.")

    mapping: List[int] = []
    plain_idx = 0
    for ch in diacritized:
        if ARABIC_DIACRITICS_RE.fullmatch(ch):
            mapped = max(0, plain_idx - 1) if plain else 0
            mapping.append(mapped)
        else:
            mapping.append(plain_idx)
            plain_idx += 1
    return mapping


def map_span(offset_map: List[int], start: int, length: int) -> Tuple[int, int]:
    """Convert a (start, length) span in diacritized text to plain-text span."""
    if not offset_map or length <= 0 or start < 0 or start >= len(offset_map):
        return (0, 0)
    end = min(len(offset_map) - 1, start + length - 1)
    plain_start = offset_map[start]
    plain_end = offset_map[end] + 1
    return (plain_start, max(0, plain_end - plain_start))


def normalize_arabic(text: str) -> str:
    """Normalize Arabic text for comparison (remove tashkeel/tatweel, unify alef)."""
    cleaned = TATWEEL_RE.sub("", strip_diacritics(text))
    cleaned = re.sub(r"[أإآٱ]", "ا", cleaned)
    return cleaned


def extract_numbers(text: str) -> List[str]:
    """Extract numeric tokens with Arabic-Indic digits converted to ASCII."""
    return [match.translate(ARABIC_DIGIT_TRANS) for match in NUMBER_RE.findall(text)]


def detect_sensitive_domain(text: str) -> Optional[SensitiveDomain]:
    """Detect whether text appears to be medical, legal, or financial."""
    lowered = text.lower()
    normalized_ar = normalize_arabic(text)
    for domain, (en_terms, ar_terms) in SENSITIVE_KEYWORDS.items():
        if any(term in lowered for term in en_terms):
            return domain
        if any(normalize_arabic(term) in normalized_ar for term in ar_terms):
            return domain
    return None
