"""Text-to-speech endpoints with caching, voice allow-list, and quota protection."""

from __future__ import annotations

import base64
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field

from app.dependencies import (
    get_optional_user,
    get_quota_guard,
    get_tts_cache,
    get_tts_provider,
)
from app.errors import AppError
from app.services.cache import LRUCache, hash_key
from app.services.quota import QuotaGuard
from app.services.tts.base import (
    ALLOWED_VOICES,
    SynthesizedAudio,
    TTSProvider,
    VoiceLang,
    default_voice_for,
)

router = APIRouter(prefix="/tts", tags=["tts"])


class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1_000)
    lang: VoiceLang
    voice: Optional[str] = None


@router.get("/voices")
def list_voices() -> dict:
    voices = [
        {
            "id": v.id,
            "lang": v.lang,
            "label_en": v.label_en,
            "label_ar": v.label_ar,
            "gender": v.gender,
            "region": v.region,
        }
        for v in ALLOWED_VOICES.values()
    ]
    return {"voices": voices}


@router.post("")
def synthesize_speech(
    payload: TTSRequest,
    request: Request,
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
    cache: LRUCache[SynthesizedAudio] = Depends(get_tts_cache),
    quota: QuotaGuard = Depends(get_quota_guard),
    provider: TTSProvider = Depends(get_tts_provider),
) -> dict:
    clean_text = payload.text.strip()
    if not clean_text:
        raise AppError(
            code="EMPTY_TEXT",
            message_en="Text cannot be empty.",
            message_ar="لا يمكن أن يكون النص فارغًا.",
            status_code=422,
        )

    voice_id = payload.voice or default_voice_for(payload.lang)
    voice_info = ALLOWED_VOICES.get(voice_id)
    if voice_info is None or voice_info.lang != payload.lang:
        raise AppError(
            code="INVALID_VOICE",
            message_en="Selected voice is not in the allowed voice list for this language.",
            message_ar="الصوت المختار غير مدرج ضمن الأصوات المسموحة لهذه اللغة.",
            status_code=400,
        )

    cache_key = hash_key(voice_id, clean_text)
    cached = cache.get(cache_key)
    if cached is not None:
        return _format_tts_response(cached, voice_id, from_cache=True)

    if not provider.is_available:
        raise AppError(
            code="TTS_UNAVAILABLE",
            message_en="Online voice is not configured on this server.",
            message_ar="الصوت الإلكتروني غير مفعّل على هذا الخادم.",
            status_code=503,
        )

    client_id = (
        f"user:{user['id']}"
        if user
        else (request.client.host if request.client else "unknown")
    )
    allowed, reason = quota.reserve(client_id, len(clean_text))
    if not allowed:
        if reason == "monthly":
            raise AppError(
                code="TTS_QUOTA",
                message_en="Monthly online voice limit reached; using device voice instead.",
                message_ar="تم بلوغ الحد الشهري للصوت الإلكتروني؛ سيتم استخدام صوت الجهاز.",
                status_code=429,
            )
        raise AppError(
            code="TTS_QUOTA",
            message_en="Daily online voice limit reached; using device voice instead.",
            message_ar="تم بلوغ الحد اليومي للصوت الإلكتروني؛ سيتم استخدام صوت الجهاز.",
            status_code=429,
        )

    try:
        result = provider.synthesize(clean_text, voice_id)
    except AppError:
        quota.refund(client_id, len(clean_text))
        raise
    except Exception as exc:
        quota.refund(client_id, len(clean_text))
        raise AppError(
            code="TTS_FAILED",
            message_en="Online voice failed for this sentence; switching to device voice.",
            message_ar="تعذّر تشغيل الصوت الإلكتروني؛ سيتم التحويل لصوت الجهاز.",
            status_code=502,
        ) from exc

    cache.set(cache_key, result)
    return _format_tts_response(result, voice_id, from_cache=False)


def _format_tts_response(
    result: SynthesizedAudio, voice_id: str, from_cache: bool
) -> dict:
    return {
        "voice": voice_id,
        "content_type": result.content_type,
        "audio_base64": base64.b64encode(result.audio_bytes).decode("ascii"),
        "timings": [
            {
                "text_offset": t.text_offset,
                "word_length": t.word_length,
                "audio_offset_ms": t.audio_offset_ms,
            }
            for t in result.timings
        ],
        "cached": from_cache,
    }
