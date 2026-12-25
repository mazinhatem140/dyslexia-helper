"""Unit tests for Arabic/English text utilities and sensitive-domain detection."""

import pytest

from app.services.text_utils import (
    build_offset_map,
    detect_language,
    detect_sensitive_domain,
    extract_numbers,
    map_span,
    normalize_arabic,
    strip_diacritics,
)


def test_detect_language_counts_words_not_letters() -> None:
    # 4 Arabic words + 1 long English word -> must be "ar", not "mixed"
    assert detect_language("درسنا photosynthesis اليوم في الفصل") == "ar"


def test_detect_language_english_arabic_mixed_and_unknown() -> None:
    assert detect_language("Plants make their own food using sunlight.") == "en"
    assert detect_language("تصنع النباتات غذاءها بنفسها.") == "ar"
    assert detect_language("Hello world مرحبا عالم") == "mixed"
    assert detect_language("12345 !@#") == "unknown"


def test_strip_diacritics_and_normalize_arabic() -> None:
    assert strip_diacritics("عَلَّمَ") == "علم"
    assert normalize_arabic("أَحْمَـــد") == "احمد"


def test_build_offset_map_and_map_span() -> None:
    diacritized = "عَلَّمَ"
    plain = "علم"
    mapping = build_offset_map(diacritized, plain)
    assert mapping == [0, 0, 1, 1, 1, 2, 2]
    assert map_span(mapping, 2, 3) == (1, 1)


def test_build_offset_map_rejects_letter_changes() -> None:
    with pytest.raises(ValueError):
        build_offset_map("عَلَّمَ", "كلم")


def test_extract_numbers_converts_arabic_indic_digits() -> None:
    assert extract_numbers("السعر ١٥٠٠ جنيه أو 250.50") == ["1500", "250.50"]


def test_detect_sensitive_domain() -> None:
    assert detect_sensitive_domain("Take one 500 mg tablet according to prescription.") == "medical"
    assert detect_sensitive_domain("يلتزم الطرف الثاني ببنود هذا العقد القانوني.") == "legal"
    assert detect_sensitive_domain("Loan interest rate and mortgage collateral apply.") == "financial"
    assert detect_sensitive_domain("Plants grow well in sunlight and water.") is None
