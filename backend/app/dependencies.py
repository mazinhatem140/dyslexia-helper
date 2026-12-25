"""FastAPI dependency wiring for singletons, auth user lookup, and test overrides."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, Header

from app.config import Settings, get_settings
from app.errors import AppError
from app.services.ai_assist import AIAssistantService
from app.services.cache import LRUCache
from app.services.db import Database, verify_session_token
from app.services.quota import QuotaGuard
from app.services.tts.azure import AzureTTSProvider
from app.services.tts.base import SynthesizedAudio, TTSProvider
from app.services.tts.edge import EdgeTTSProvider


@lru_cache
def get_tts_cache() -> LRUCache[SynthesizedAudio]:
    settings = get_settings()
    return LRUCache[SynthesizedAudio](max_size=settings.tts_cache_size)


@lru_cache
def get_quota_guard() -> QuotaGuard:
    settings = get_settings()
    return QuotaGuard(
        monthly_limit=settings.tts_monthly_char_limit,
        daily_user_limit=settings.tts_daily_user_char_limit,
    )


@lru_cache
def get_database() -> Database:
    settings = get_settings()
    return Database(Path(settings.database_path))


def get_tts_provider() -> TTSProvider:
    settings: Settings = get_settings()
    if settings.azure_configured:
        return AzureTTSProvider(
            speech_key=settings.azure_speech_key,
            speech_region=settings.azure_speech_region,
        )
    return EdgeTTSProvider()


def get_ai_service() -> AIAssistantService:
    return AIAssistantService(settings=get_settings())


def get_optional_user(
    authorization: Optional[str] = Header(default=None),
    settings: Settings = Depends(get_settings),
    db: Database = Depends(get_database),
) -> Optional[Dict[str, Any]]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization[7:].strip()
    user_id = verify_session_token(token, settings.auth_secret)
    if not user_id:
        return None
    return db.get_user(user_id)


def get_current_user(
    user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, Any]:
    if not user:
        raise AppError(
            code="UNAUTHORIZED",
            message_en="Please sign in to access your saved account.",
            message_ar="يرجى تسجيل الدخول للوصول إلى حسابك المحفوظ.",
            status_code=401,
        )
    return user


_feedback_log: List[Dict[str, str]] = []


def get_feedback_log() -> List[Dict[str, str]]:
    return _feedback_log
