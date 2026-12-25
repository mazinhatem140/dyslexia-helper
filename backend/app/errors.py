"""Unified bilingual error format and FastAPI exception handlers."""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Domain error carrying bilingual messages for frontend display."""

    def __init__(
        self,
        code: str,
        message_en: str,
        message_ar: str,
        status_code: int = 400,
    ) -> None:
        super().__init__(message_en)
        self.code = code
        self.message_en = message_en
        self.message_ar = message_ar
        self.status_code = status_code


def error_payload(code: str, message_en: str, message_ar: str) -> dict:
    """Build standard API error body."""
    return {
        "error": {
            "code": code,
            "message_en": message_en,
            "message_ar": message_ar,
        }
    }


def register_error_handlers(app: FastAPI) -> None:
    """Attach global bilingual exception handlers to the FastAPI app."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=error_payload(exc.code, exc.message_en, exc.message_ar),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        detail = "; ".join(
            f"{'.'.join(str(p) for p in err.get('loc', []))}: {err.get('msg', '')}"
            for err in exc.errors()
        )
        return JSONResponse(
            status_code=422,
            content=error_payload(
                "VALIDATION_ERROR",
                f"Invalid request input: {detail}" if detail else "Invalid request input.",
                "البيانات المُرسلة غير صالحة. يرجى التحقق من المدخلات.",
            ),
        )

    @app.exception_handler(HTTPException)
    async def handle_http_exception(
        _request: Request, exc: HTTPException
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=error_payload(
                f"HTTP_{exc.status_code}",
                str(exc.detail) if exc.detail else "Request failed.",
                "تعذّر تنفيذ الطلب.",
            ),
        )
