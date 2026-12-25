"""API integration tests for health, CORS, text analysis, and AI assistant endpoints."""

from fastapi.testclient import TestClient

from app.config import ENV_FILE
from app.main import FRONTEND_DIST_DIR, create_app


def test_env_path_points_to_backend_dir() -> None:
    assert ENV_FILE.name == ".env"
    assert ENV_FILE.parent.name == "backend"


def test_spa_root_serves_when_dist_built() -> None:
    if not (FRONTEND_DIST_DIR / "index.html").is_file():
        return
    client = TestClient(create_app())
    resp = client.get("/")
    assert resp.status_code == 200
    assert "Dyslexia Helper" in resp.text


def test_health_and_cors() -> None:
    client = TestClient(create_app())

    health = client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.headers.get("access-control-allow-origin") == "http://localhost:5173"

    blocked = client.get("/api/v1/health", headers={"Origin": "https://evil.example.com"})
    assert blocked.status_code == 200
    assert "access-control-allow-origin" not in blocked.headers


def test_text_analyze_endpoint() -> None:
    client = TestClient(create_app())
    resp = client.post(
        "/api/v1/text/analyze",
        json={"text": "تصنع النباتات غذاءها بنفسها"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["language"] == "ar"
    assert data["direction"] == "rtl"
    assert data["word_count"] == 4


def test_ai_explain_simplify_summarize_tashkeel_and_feedback() -> None:
    client = TestClient(create_app())

    explain = client.post(
        "/api/v1/ai/explain",
        json={"word": "photosynthesis", "context": "Plants use photosynthesis.", "lang": "en"},
    )
    assert explain.status_code == 200
    assert "sunlight" in explain.json()["definition"].lower()

    simplify = client.post(
        "/api/v1/ai/simplify",
        json={
            "text": "The borrower is obligated to provide collateral for this loan agreement.",
            "lang": "en",
        },
    )
    assert simplify.status_code == 200
    assert simplify.json()["safety_warning"] is not None
    assert simplify.json()["safety_warning"]["domain"] in ("legal", "financial")

    summarize = client.post(
        "/api/v1/ai/summarize",
        json={
            "text": "Plants use sunlight. Water travels up the stem. Leaves make sugar. Sugar feeds the plant.",
            "lang": "en",
        },
    )
    assert summarize.status_code == 200
    assert len(summarize.json()["bullets"]) >= 2
    assert "AI summary" in summarize.json()["label_en"]

    tashkeel = client.post(
        "/api/v1/ai/tashkeel",
        json={"text": "تصنع النباتات غذاءها بنفسها"},
    )
    assert tashkeel.status_code == 200
    assert tashkeel.json()["diacritized"] != tashkeel.json()["plain"]

    feedback = client.post(
        "/api/v1/ai/feedback",
        json={"feature": "simplify", "rating": "up", "source": "local"},
    )
    assert feedback.status_code == 200
    assert feedback.json()["recorded"] is True
