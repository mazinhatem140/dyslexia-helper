"""Unit and endpoint tests for TTS cache, quota guard, and Azure tick conversion."""

from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.dependencies import get_quota_guard, get_tts_cache, get_tts_provider
from app.main import create_app
from app.services.cache import LRUCache, hash_key
from app.services.quota import QuotaGuard
from app.services.tts.azure import ticks_to_ms
from app.services.tts.base import SynthesizedAudio, WordTiming
from app.services.tts.edge import map_word_boundaries


class FakeClock:
    def __init__(self, current: datetime) -> None:
        self.current = current

    def __call__(self) -> datetime:
        return self.current


class FakeTTSProvider:
    def __init__(self, available: bool = True, should_fail: bool = False) -> None:
        self._available = available
        self._should_fail = should_fail
        self.calls = 0

    @property
    def is_available(self) -> bool:
        return self._available

    def synthesize(self, text: str, voice: str) -> SynthesizedAudio:
        self.calls += 1
        if self._should_fail:
            raise RuntimeError("Simulated provider failure")
        return SynthesizedAudio(
            audio_bytes=b"FAKE_MP3_DATA",
            content_type="audio/mpeg",
            timings=[WordTiming(text_offset=0, word_length=len(text.split()[0]), audio_offset_ms=50)],
        )


def test_ticks_to_ms() -> None:
    assert ticks_to_ms(3_500_000) == 350


def test_map_word_boundaries_matches_sequential_offsets() -> None:
    timings = map_word_boundaries(
        "Plants make food, and plants grow.",
        [("Plants", 1_000_000), ("make", 4_500_000), ("plants", 12_000_000)],
    )
    assert [(t.text_offset, t.word_length, t.audio_offset_ms) for t in timings] == [
        (0, 6, 100),
        (7, 4, 450),
        (22, 6, 1200),
    ]


def test_lru_cache_eviction_and_hashing() -> None:
    cache: LRUCache[str] = LRUCache(max_size=2)
    k1 = hash_key("v1", "one")
    k2 = hash_key("v1", "two")
    k3 = hash_key("v1", "three")
    assert "one" not in k1

    cache.set(k1, "a")
    cache.set(k2, "b")
    assert cache.get(k1) == "a"  # refreshes k1
    cache.set(k3, "c")  # evicts k2
    assert cache.get(k2) is None
    assert cache.get(k1) == "a"
    assert cache.get(k3) == "c"


def test_quota_guard_resets_and_refunds() -> None:
    clock = FakeClock(datetime(2026, 12, 15, 10, 0, tzinfo=timezone.utc))
    guard = QuotaGuard(monthly_limit=100, daily_user_limit=40, clock=clock)

    assert guard.reserve("u1", 30) == (True, "ok")
    assert guard.reserve("u1", 15) == (False, "daily")
    guard.refund("u1", 30)
    assert guard.reserve("u1", 35) == (True, "ok")

    # Next day resets daily cap, keeps monthly usage
    clock.current = datetime(2026, 12, 16, 10, 0, tzinfo=timezone.utc)
    assert guard.reserve("u1", 35) == (True, "ok")
    assert guard.reserve("u2", 35) == (False, "monthly")

    # Next month resets monthly cap too
    clock.current = datetime(2027, 1, 1, 10, 0, tzinfo=timezone.utc)
    assert guard.reserve("u2", 35) == (True, "ok")


def test_tts_endpoint_caching_validation_and_error_refund() -> None:
    app = create_app()
    fake = FakeTTSProvider(available=True)
    cache: LRUCache[SynthesizedAudio] = LRUCache(max_size=10)
    quota = QuotaGuard(monthly_limit=500, daily_user_limit=100)

    app.dependency_overrides[get_tts_provider] = lambda: fake
    app.dependency_overrides[get_tts_cache] = lambda: cache
    app.dependency_overrides[get_quota_guard] = lambda: quota

    client = TestClient(app)

    # 1. Invalid voice rejected
    bad_voice = client.post("/api/v1/tts", json={"text": "Hello", "lang": "en", "voice": "bad-voice"})
    assert bad_voice.status_code == 400
    assert bad_voice.json()["error"]["code"] == "INVALID_VOICE"

    # 2. First synthesis uses provider and quota
    ok1 = client.post("/api/v1/tts", json={"text": "Hello world", "lang": "en"})
    assert ok1.status_code == 200
    assert ok1.json()["cached"] is False
    assert fake.calls == 1

    # 3. Second identical request hits cache with zero extra provider calls or quota
    ok2 = client.post("/api/v1/tts", json={"text": "Hello world", "lang": "en"})
    assert ok2.status_code == 200
    assert ok2.json()["cached"] is True
    assert fake.calls == 1
    assert quota.snapshot("testclient")["daily_user_used"] == len("Hello world")

    # 4. Failing provider returns 502 and refunds quota
    failing = FakeTTSProvider(available=True, should_fail=True)
    app.dependency_overrides[get_tts_provider] = lambda: failing
    before = quota.snapshot("testclient")["daily_user_used"]
    err = client.post("/api/v1/tts", json={"text": "Another sentence", "lang": "en"})
    assert err.status_code == 502
    assert err.json()["error"]["code"] == "TTS_FAILED"
    assert quota.snapshot("testclient")["daily_user_used"] == before


def test_tts_unavailable_returns_bilingual_503() -> None:
    app = create_app()
    app.dependency_overrides[get_tts_provider] = lambda: FakeTTSProvider(available=False)
    app.dependency_overrides[get_tts_cache] = lambda: LRUCache(max_size=10)
    client = TestClient(app)

    resp = client.post("/api/v1/tts", json={"text": "Hello", "lang": "en"})
    assert resp.status_code == 503
    body = resp.json()["error"]
    assert body["code"] == "TTS_UNAVAILABLE"
    assert body["message_en"]
    assert body["message_ar"]
