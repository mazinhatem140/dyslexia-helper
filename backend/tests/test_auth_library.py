"""Tests for optional user accounts, 16+ requirement, consent, synced library, and deletion."""

from pathlib import Path

from fastapi.testclient import TestClient

from app.dependencies import get_database
from app.main import create_app
from app.services.db import Database


def _create_isolated_client(tmp_path: Path) -> TestClient:
    db = Database(tmp_path / "test.db")
    app = create_app()
    app.dependency_overrides[get_database] = lambda: db
    return TestClient(app)


def test_register_requires_16_plus_confirmation(tmp_path: Path) -> None:
    client = _create_isolated_client(tmp_path)
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "young@example.com",
            "password": "password123",
            "name": "Young Reader",
            "age_confirmed": False,
        },
    )
    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "AGE_CONFIRMATION_REQUIRED"


def test_account_library_stats_export_and_delete(tmp_path: Path) -> None:
    client = _create_isolated_client(tmp_path)

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "nour@example.com",
            "password": "password123",
            "name": "Nour",
            "age_confirmed": True,
        },
    )
    assert reg.status_code == 200
    token = reg.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Saving without consent fails with CONSENT_REQUIRED
    no_consent = client.put(
        "/api/v1/library/doc-1",
        headers=headers,
        json={"title": "Lecture 1", "text": "Plants make food.", "last_sentence_index": 0, "consent": False},
    )
    assert no_consent.status_code == 403
    assert no_consent.json()["error"]["code"] == "CONSENT_REQUIRED"

    # Saving with consent succeeds and stores reading position
    saved = client.put(
        "/api/v1/library/doc-1",
        headers=headers,
        json={
            "title": "Lecture 1",
            "text": "Plants make food. Sunlight helps.",
            "last_sentence_index": 1,
            "consent": True,
        },
    )
    assert saved.status_code == 200
    assert saved.json()["document"]["lastSentenceIndex"] == 1

    # Record activity & verify export
    client.post("/api/v1/stats/activity", headers=headers, json={"delta_seconds": 90, "finished_doc": True})
    exported = client.get("/api/v1/auth/export", headers=headers)
    assert exported.status_code == 200
    assert len(exported.json()["library"]) == 1
    assert exported.json()["stats"]["totalSecondsRead"] == 90
    assert exported.json()["stats"]["documentsFinished"] == 1

    # Delete account erases everything
    deleted = client.delete("/api/v1/auth/me", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    me_after = client.get("/api/v1/auth/me", headers=headers)
    assert me_after.status_code == 401
