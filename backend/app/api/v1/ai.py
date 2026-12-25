"""AI reading assistant endpoints (explain word, simplify, summarize, tashkeel, feedback)."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.dependencies import get_ai_service, get_feedback_log
from app.services.ai_assist import AIAssistantService

router = APIRouter(prefix="/ai", tags=["ai"])


class ExplainWordRequest(BaseModel):
    word: str = Field(..., min_length=1, max_length=120)
    context: str = Field(default="", max_length=600)
    lang: Optional[Literal["ar", "en"]] = None
    consent: bool = False


class TextAssistRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=15_000)
    lang: Optional[Literal["ar", "en"]] = None
    consent: bool = False


class TashkeelRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=15_000)


class FeedbackRequest(BaseModel):
    feature: Literal["explain", "simplify", "summarize", "tashkeel"]
    rating: Literal["up", "down"]
    source: Literal["local", "cloud"] = "local"


@router.post("/explain")
def explain_word(
    payload: ExplainWordRequest,
    service: AIAssistantService = Depends(get_ai_service),
) -> dict:
    return service.explain_word(
        word=payload.word,
        context=payload.context,
        lang=payload.lang,
        consent=payload.consent,
    )


@router.post("/simplify")
def simplify_text(
    payload: TextAssistRequest,
    service: AIAssistantService = Depends(get_ai_service),
) -> dict:
    return service.simplify_text(
        text=payload.text,
        lang=payload.lang,
        consent=payload.consent,
    )


@router.post("/summarize")
def summarize_text(
    payload: TextAssistRequest,
    service: AIAssistantService = Depends(get_ai_service),
) -> dict:
    return service.summarize_text(
        text=payload.text,
        lang=payload.lang,
        consent=payload.consent,
    )


@router.post("/tashkeel")
def add_tashkeel(
    payload: TashkeelRequest,
    service: AIAssistantService = Depends(get_ai_service),
) -> dict:
    return service.add_tashkeel(text=payload.text)


@router.post("/feedback")
def record_feedback(
    payload: FeedbackRequest,
    log: List[Dict[str, str]] = Depends(get_feedback_log),
) -> dict:
    log.append(
        {
            "feature": payload.feature,
            "rating": payload.rating,
            "source": payload.source,
        }
    )
    return {"recorded": True, "total_feedback": len(log)}
