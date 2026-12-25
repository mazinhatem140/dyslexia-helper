"""API v1 router registration."""

from fastapi import APIRouter

from app.api.v1 import ai, auth, files, health, library, text, tts

router = APIRouter(prefix="/api/v1")
router.include_router(health.router)
router.include_router(text.router)
router.include_router(tts.router)
router.include_router(ai.router)
router.include_router(auth.router)
router.include_router(library.router)
router.include_router(files.router)
