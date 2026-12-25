"""Health check endpoint reporting service readiness without leaking secrets."""

from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.dependencies import get_tts_provider
from app.services.tts.base import TTSProvider

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check(
    settings: Settings = Depends(get_settings),
    tts_provider: TTSProvider = Depends(get_tts_provider),
) -> dict:
    return {
        "status": "ok",
        "version": settings.app_version,
        "services": {
            "tts_cloud_configured": tts_provider.is_available,
            "ai_cloud_configured": settings.ai_cloud_configured,
            "ai_local_ready": True,
        },
    }
