"""TTS abstraction and voice allow-list."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Literal, Protocol

VoiceLang = Literal["ar", "en"]


@dataclass(frozen=True)
class VoiceInfo:
    id: str
    lang: VoiceLang
    label_en: str
    label_ar: str
    gender: Literal["female", "male"]
    region: str


@dataclass(frozen=True)
class WordTiming:
    text_offset: int
    word_length: int
    audio_offset_ms: int


@dataclass(frozen=True)
class SynthesizedAudio:
    audio_bytes: bytes
    content_type: str
    timings: List[WordTiming]


ALLOWED_VOICES: Dict[str, VoiceInfo] = {
    "ar-EG-SalmaNeural": VoiceInfo(
        id="ar-EG-SalmaNeural",
        lang="ar",
        label_en="Salma (Egyptian Arabic)",
        label_ar="سلمى (العربية المصرية)",
        gender="female",
        region="ar-EG",
    ),
    "ar-EG-ShakirNeural": VoiceInfo(
        id="ar-EG-ShakirNeural",
        lang="ar",
        label_en="Shakir (Egyptian Arabic)",
        label_ar="شاكر (العربية المصرية)",
        gender="male",
        region="ar-EG",
    ),
    "ar-SA-ZariyahNeural": VoiceInfo(
        id="ar-SA-ZariyahNeural",
        lang="ar",
        label_en="Zariyah (Saudi Arabic)",
        label_ar="زارية (العربية السعودية)",
        gender="female",
        region="ar-SA",
    ),
    "ar-SA-HamedNeural": VoiceInfo(
        id="ar-SA-HamedNeural",
        lang="ar",
        label_en="Hamed (Saudi Arabic)",
        label_ar="حامد (العربية السعودية)",
        gender="male",
        region="ar-SA",
    ),
    "en-US-JennyNeural": VoiceInfo(
        id="en-US-JennyNeural",
        lang="en",
        label_en="Jenny (US English)",
        label_ar="جيني (الإنجليزية الأمريكية)",
        gender="female",
        region="en-US",
    ),
    "en-US-GuyNeural": VoiceInfo(
        id="en-US-GuyNeural",
        lang="en",
        label_en="Guy (US English)",
        label_ar="جاي (الإنجليزية الأمريكية)",
        gender="male",
        region="en-US",
    ),
    "en-GB-SoniaNeural": VoiceInfo(
        id="en-GB-SoniaNeural",
        lang="en",
        label_en="Sonia (UK English)",
        label_ar="سونيا (الإنجليزية البريطانية)",
        gender="female",
        region="en-GB",
    ),
    "en-GB-RyanNeural": VoiceInfo(
        id="en-GB-RyanNeural",
        lang="en",
        label_en="Ryan (UK English)",
        label_ar="رايان (الإنجليزية البريطانية)",
        gender="male",
        region="en-GB",
    ),
}


def default_voice_for(lang: VoiceLang) -> str:
    """Return default allow-listed voice ID for a language."""
    return "ar-EG-SalmaNeural" if lang == "ar" else "en-US-JennyNeural"


class TTSProvider(Protocol):
    """Protocol implemented by cloud TTS providers and test fakes."""

    @property
    def is_available(self) -> bool: ...

    def synthesize(self, text: str, voice: str) -> SynthesizedAudio: ...
