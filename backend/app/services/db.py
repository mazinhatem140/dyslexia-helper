"""SQLite persistence for optional user accounts, synced library, settings, and activity stats."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from app.errors import AppError


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        dklen=32,
    )
    return f"{salt}${base64.b64encode(derived).decode('ascii')}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_b64 = stored_hash.split("$", 1)
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt.encode("utf-8"),
            n=16384,
            r=8,
            p=1,
            dklen=32,
        )
        actual_b64 = base64.b64encode(derived).decode("ascii")
        return hmac.compare_digest(actual_b64, expected_b64)
    except Exception:
        return False


def create_session_token(user_id: str, secret: str, ttl_seconds: int = 60 * 60 * 24 * 14) -> str:
    payload = {"sub": user_id, "exp": int(time.time()) + ttl_seconds}
    raw = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8")).decode("ascii")
    sig = hmac.new(secret.encode("utf-8"), raw.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def verify_session_token(token: str, secret: str) -> Optional[str]:
    try:
        raw, sig = token.split(".", 1)
        expected = hmac.new(secret.encode("utf-8"), raw.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        padded = raw + "=" * (-len(raw) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        sub = payload.get("sub")
        return str(sub) if sub else None
    except Exception:
        return None


class Database:
    """Thread-safe SQLite wrapper using short-lived connections per operation."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self.connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    email TEXT UNIQUE NOT NULL,
                    name TEXT NOT NULL DEFAULT '',
                    password_hash TEXT NOT NULL,
                    age_confirmed INTEGER NOT NULL DEFAULT 1,
                    cloud_consent INTEGER NOT NULL DEFAULT 0,
                    settings_json TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS documents (
                    id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    text TEXT NOT NULL,
                    language TEXT NOT NULL,
                    last_sentence_index INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (id, user_id),
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS user_stats (
                    user_id TEXT PRIMARY KEY,
                    total_seconds_read INTEGER NOT NULL DEFAULT 0,
                    documents_finished INTEGER NOT NULL DEFAULT 0,
                    sessions_count INTEGER NOT NULL DEFAULT 0,
                    last_active_at TEXT,
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                """
            )

    def create_user(
        self,
        email: str,
        password: str,
        name: str = "",
        age_confirmed: bool = False,
    ) -> Dict[str, Any]:
        if not age_confirmed:
            raise AppError(
                code="AGE_CONFIRMATION_REQUIRED",
                message_en="You must confirm that you are 16 or older to create an account.",
                message_ar="يجب تأكيد أن عمرك 16 عامًا أو أكثر لإنشاء حساب.",
                status_code=400,
            )

        clean_email = email.strip().lower()
        user_id = secrets.token_hex(12)
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

        with self.connect() as conn:
            existing = conn.execute("SELECT id FROM users WHERE email = ?", (clean_email,)).fetchone()
            if existing:
                raise AppError(
                    code="EMAIL_EXISTS",
                    message_en="An account with this email already exists.",
                    message_ar="يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل.",
                    status_code=409,
                )
            conn.execute(
                """
                INSERT INTO users (id, email, name, password_hash, age_confirmed, cloud_consent, settings_json, created_at)
                VALUES (?, ?, ?, ?, 1, 0, '{}', ?)
                """,
                (user_id, clean_email, name.strip(), hash_password(password), now),
            )
            conn.execute("INSERT INTO user_stats (user_id) VALUES (?)", (user_id,))

        return self.get_user(user_id)  # type: ignore[return-value]

    def authenticate(self, email: str, password: str) -> Dict[str, Any]:
        clean_email = email.strip().lower()
        with self.connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (clean_email,)).fetchone()
        if not row or not verify_password(password, row["password_hash"]):
            raise AppError(
                code="INVALID_CREDENTIALS",
                message_en="Incorrect email or password.",
                message_ar="البريد الإلكتروني أو كلمة المرور غير صحيحة.",
                status_code=401,
            )
        return self._serialize_user(row)

    def get_user(self, user_id: str) -> Optional[Dict[str, Any]]:
        with self.connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return self._serialize_user(row) if row else None

    def update_user_settings(
        self,
        user_id: str,
        settings: Dict[str, Any],
        cloud_consent: Optional[bool] = None,
    ) -> Dict[str, Any]:
        with self.connect() as conn:
            if cloud_consent is not None:
                conn.execute(
                    "UPDATE users SET settings_json = ?, cloud_consent = ? WHERE id = ?",
                    (json.dumps(settings), 1 if cloud_consent else 0, user_id),
                )
            else:
                conn.execute(
                    "UPDATE users SET settings_json = ? WHERE id = ?",
                    (json.dumps(settings), user_id),
                )
        user = self.get_user(user_id)
        if not user:
            raise AppError("USER_NOT_FOUND", "Account not found.", "الحساب غير موجود.", 404)
        return user

    def delete_user(self, user_id: str) -> None:
        with self.connect() as conn:
            conn.execute("DELETE FROM users WHERE id = ?", (user_id,))

    def list_documents(self, user_id: str) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                """
                SELECT id, title, text, language, last_sentence_index, updated_at
                FROM documents
                WHERE user_id = ?
                ORDER BY updated_at DESC
                """,
                (user_id,),
            ).fetchall()
        return [
            {
                "id": r["id"],
                "title": r["title"],
                "text": r["text"],
                "language": r["language"],
                "lastSentenceIndex": r["last_sentence_index"],
                "updatedAt": r["updated_at"],
            }
            for r in rows
        ]

    def upsert_document(
        self,
        user_id: str,
        doc_id: str,
        title: str,
        text: str,
        language: str,
        last_sentence_index: int,
    ) -> Dict[str, Any]:
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO documents (id, user_id, title, text, language, last_sentence_index, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id, user_id) DO UPDATE SET
                    title = excluded.title,
                    text = excluded.text,
                    language = excluded.language,
                    last_sentence_index = excluded.last_sentence_index,
                    updated_at = excluded.updated_at
                """,
                (doc_id, user_id, title.strip() or "Untitled", text, language, max(0, last_sentence_index), now),
            )
        return {
            "id": doc_id,
            "title": title.strip() or "Untitled",
            "text": text,
            "language": language,
            "lastSentenceIndex": max(0, last_sentence_index),
            "updatedAt": now,
        }

    def delete_document(self, user_id: str, doc_id: str) -> None:
        with self.connect() as conn:
            conn.execute("DELETE FROM documents WHERE id = ? AND user_id = ?", (doc_id, user_id))

    def get_stats(self, user_id: str) -> Dict[str, Any]:
        with self.connect() as conn:
            row = conn.execute("SELECT * FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return {"totalSecondsRead": 0, "documentsFinished": 0, "sessionsCount": 0, "lastActiveAt": None}
        return {
            "totalSecondsRead": row["total_seconds_read"],
            "documentsFinished": row["documents_finished"],
            "sessionsCount": row["sessions_count"],
            "lastActiveAt": row["last_active_at"],
        }

    def add_activity(self, user_id: str, delta_seconds: int, finished_doc: bool) -> Dict[str, Any]:
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO user_stats (user_id, total_seconds_read, documents_finished, sessions_count, last_active_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    total_seconds_read = user_stats.total_seconds_read + excluded.total_seconds_read,
                    documents_finished = user_stats.documents_finished + excluded.documents_finished,
                    sessions_count = user_stats.sessions_count + excluded.sessions_count,
                    last_active_at = excluded.last_active_at
                """,
                (
                    user_id,
                    max(0, delta_seconds),
                    1 if finished_doc else 0,
                    1 if delta_seconds > 0 else 0,
                    now,
                ),
            )
        return self.get_stats(user_id)

    @staticmethod
    def _serialize_user(row: sqlite3.Row) -> Dict[str, Any]:
        try:
            settings = json.loads(row["settings_json"])
        except Exception:
            settings = {}
        return {
            "id": row["id"],
            "email": row["email"],
            "name": row["name"],
            "age_confirmed": bool(row["age_confirmed"]),
            "cloud_consent": bool(row["cloud_consent"]),
            "settings": settings,
            "created_at": row["created_at"],
        }
