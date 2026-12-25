"""Free neural TTS fallback provider using edge-tts with word-boundary timings."""

from __future__ import annotations

import asyncio
import importlib.util
from typing import List

from app.errors import AppError
from app.services.tts.azure import ticks_to_ms
from app.services.tts.base import SynthesizedAudio, WordTiming


def map_word_boundaries(text: str, boundaries: List[tuple[str, int]]) -> List[WordTiming]:
    """Match WordBoundary token strings sequentially to UTF-16-like char offsets in text."""
    timings: List[WordTiming] = []
    cursor = 0
    lower_text = text.lower()

    for raw_word, offset_ticks in boundaries:
        token = raw_word.strip()
        if not token:
            continue
        idx = text.find(token, cursor)
        if idx < 0:
            idx = lower_text.find(token.lower(), cursor)
        if idx < 0:
            idx = cursor
        else:
            cursor = idx + len(token)

        timings.append(
            WordTiming(
                text_offset=idx,
                word_length=len(token),
                audio_offset_ms=ticks_to_ms(offset_ticks),
            )
        )
    return timings


async def _synthesize_async(text: str, voice: str) -> SynthesizedAudio:
    import edge_tts  # type: ignore

    communicate = edge_tts.Communicate(text=text, voice=voice, boundary="WordBoundary")
    audio_chunks: List[bytes] = []
    raw_boundaries: List[tuple[str, int]] = []

    async for chunk in communicate.stream():
        chunk_type = chunk.get("type")
        if chunk_type == "audio":
            data = chunk.get("data")
            if isinstance(data, (bytes, bytearray)):
                audio_chunks.append(bytes(data))
        elif chunk_type == "WordBoundary":
            word_text = str(chunk.get("text", ""))
            offset_ticks = int(chunk.get("offset", 0))
            raw_boundaries.append((word_text, offset_ticks))

    return SynthesizedAudio(
        audio_bytes=b"".join(audio_chunks),
        content_type="audio/mpeg",
        timings=map_word_boundaries(text, raw_boundaries),
    )


class EdgeTTSProvider:
    """Zero-key neural TTS provider backed by edge-tts when installed."""

    @property
    def is_available(self) -> bool:
        return importlib.util.find_spec("edge_tts") is not None

    def synthesize(self, text: str, voice: str) -> SynthesizedAudio:
        if not self.is_available:
            raise AppError(
                code="TTS_UNAVAILABLE",
                message_en="Online voice is not configured on this server.",
                message_ar="الصوت الإلكتروني غير مفعّل على هذا الخادم.",
                status_code=503,
            )
        try:
            result = asyncio.run(_synthesize_async(text, voice))
        except Exception as exc:
            raise AppError(
                code="TTS_FAILED",
                message_en="Online voice failed for this sentence; switching to fallback.",
                message_ar="تعذّر تشغيل الصوت الإلكتروني؛ سيتم التحويل للبديل.",
                status_code=502,
            ) from exc

        if not result.audio_bytes:
            raise AppError(
                code="TTS_FAILED",
                message_en="Online voice returned empty audio.",
                message_ar="لم يرجع الصوت الإلكتروني أي صوت.",
                status_code=502,
            )
        return result
