"""Optional user accounts (16+ confirmation, zero medical questions, full delete & export)."""

from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.config import Settings, get_settings
from app.dependencies import get_current_user, get_database
from app.services.db import Database, create_session_token

router = APIRouter(prefix="/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    name: str = Field(default="", max_length=100)
    age_confirmed: bool = False


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)


class SettingsUpdateRequest(BaseModel):
    settings: Dict[str, Any]
    cloud_consent: Optional[bool] = None


@router.post("/register")
def register(
    payload: RegisterRequest,
    settings: Settings = Depends(get_settings),
    db: Database = Depends(get_database),
) -> dict:
    user = db.create_user(
        email=payload.email,
        password=payload.password,
        name=payload.name,
        age_confirmed=payload.age_confirmed,
    )
    token = create_session_token(user["id"], settings.auth_secret)
    return {"token": token, "user": user}


@router.post("/login")
def login(
    payload: LoginRequest,
    settings: Settings = Depends(get_settings),
    db: Database = Depends(get_database),
) -> dict:
    user = db.authenticate(email=payload.email, password=payload.password)
    token = create_session_token(user["id"], settings.auth_secret)
    return {"token": token, "user": user}


@router.get("/me")
def me(user: Dict[str, Any] = Depends(get_current_user)) -> dict:
    return {"user": user}


@router.put("/settings")
def save_user_settings(
    payload: SettingsUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    updated = db.update_user_settings(
        user_id=user["id"],
        settings=payload.settings,
        cloud_consent=payload.cloud_consent,
    )
    return {"user": updated}


@router.get("/export")
def export_account_data(
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    return {
        "user": user,
        "library": db.list_documents(user["id"]),
        "stats": db.get_stats(user["id"]),
    }


@router.delete("/me")
def delete_account(
    user: Dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_database),
) -> dict:
    db.delete_user(user["id"])
    return {"deleted": True}
