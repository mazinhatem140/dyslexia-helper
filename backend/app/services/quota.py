"""In-memory free-tier character quota guard with monthly and per-user daily caps."""

from __future__ import annotations

from datetime import datetime, timezone
from threading import Lock
from typing import Callable, Dict, Tuple


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class QuotaGuard:
    """Tracks monthly global characters and per-user daily characters."""

    def __init__(
        self,
        monthly_limit: int = 450_000,
        daily_user_limit: int = 20_000,
        clock: Callable[[], datetime] = _utc_now,
    ) -> None:
        self.monthly_limit = monthly_limit
        self.daily_user_limit = daily_user_limit
        self._clock = clock
        self._lock = Lock()
        now = self._clock()
        self._current_month = (now.year, now.month)
        self._current_day = (now.year, now.month, now.day)
        self._monthly_used = 0
        self._daily_by_user: Dict[str, int] = {}

    def _rollover_if_needed(self) -> None:
        now = self._clock()
        month_key = (now.year, now.month)
        day_key = (now.year, now.month, now.day)
        if month_key != self._current_month:
            self._current_month = month_key
            self._monthly_used = 0
        if day_key != self._current_day:
            self._current_day = day_key
            self._daily_by_user.clear()

    def reserve(self, user_id: str, chars: int) -> Tuple[bool, str]:
        """Reserve `chars` for `user_id`. Returns (allowed, reason)."""
        if chars < 0:
            raise ValueError("chars must be non-negative")
        with self._lock:
            self._rollover_if_needed()
            if self._monthly_used + chars > self.monthly_limit:
                return (False, "monthly")
            user_used = self._daily_by_user.get(user_id, 0)
            if user_used + chars > self.daily_user_limit:
                return (False, "daily")
            self._monthly_used += chars
            self._daily_by_user[user_id] = user_used + chars
            return (True, "ok")

    def refund(self, user_id: str, chars: int) -> None:
        """Refund reserved characters when a downstream provider call fails."""
        if chars <= 0:
            return
        with self._lock:
            self._rollover_if_needed()
            self._monthly_used = max(0, self._monthly_used - chars)
            if user_id in self._daily_by_user:
                self._daily_by_user[user_id] = max(0, self._daily_by_user[user_id] - chars)

    def snapshot(self, user_id: str) -> dict:
        """Return current quota usage numbers for diagnostics."""
        with self._lock:
            self._rollover_if_needed()
            return {
                "monthly_used": self._monthly_used,
                "monthly_limit": self.monthly_limit,
                "daily_user_used": self._daily_by_user.get(user_id, 0),
                "daily_user_limit": self.daily_user_limit,
            }
