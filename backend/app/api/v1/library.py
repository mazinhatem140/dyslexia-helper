"""Synced personal library and activity-only stats for signed-in users."""

from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.dependencies import get_current_user, get_database
from app.errors import AppError
from app.services.db import Database
from app.services.text_utils import detect_language

router = APIRouter(tags=["library"])


class DocumentSaveRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    text: str = Field(..., min_length=1, max_length=100_000)
    last_sentence_index: int = Field(default=0, ge=0)
    consent: bool = False


class ActivityUpdateRequest(BaseModel):
    delta_seconds: int = Field(default=0, ge=0, le=86_400)
    finished_doc: bool = False


@router.get("/library")
def list_library(
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    return {"documents": db.list_documents(user["id"])}


@router.put("/library/{doc_id}")
def save_library_document(
    doc_id: str,
    payload: DocumentSaveRequest,
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    if not payload.consent and not user.get("cloud_consent"):
        raise AppError(
            code="CONSENT_REQUIRED",
            message_en="Please confirm storage consent before saving documents to your account.",
            message_ar="يرجى الموافقة على حفظ المستندات في حسابك قبل المتابعة.",
            status_code=403,
        )
    if payload.consent and not user.get("cloud_consent"):
        db.update_user_settings(user["id"], user.get("settings", {}), cloud_consent=True)

    language = detect_language(payload.text)
    doc = db.upsert_document(
        user_id=user["id"],
        doc_id=doc_id,
        title=payload.title,
        text=payload.text,
        language=language,
        last_sentence_index=payload.last_sentence_index,
    )
    return {"document": doc}


@router.delete("/library/{doc_id}")
def remove_library_document(
    doc_id: str,
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    db.delete_document(user["id"], doc_id)
    return {"deleted": True}


@router.get("/stats")
def get_activity_stats(
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    return {"stats": db.get_stats(user["id"])}


@router.post("/stats/activity")
def record_activity(
    payload: ActivityUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    stats = db.add_activity(
        user_id=user["id"],
        delta_seconds=payload.delta_seconds,
        finished_doc=payload.finished_doc,
    )
    return {"stats": stats}
