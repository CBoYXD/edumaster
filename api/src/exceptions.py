"""API errors. Every error is returned as `{"error": "<message>"}` with a Ukrainian message."""

import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger('mogformulas.api')

# Validation messages by request field (alias); anything else gets the generic one.
FIELD_MESSAGES = {
    'username': 'Логін: 3–32 символи, лише a-z, 0-9, _ . -',
    'password': 'Пароль має містити від 8 до 128 символів',
    'callsign': 'Позивний має містити від 2 до 24 символів',
    'preferredWorld': 'Невідомий світ',
}
GENERIC_VALIDATION_MESSAGE = 'Некоректні дані'


class ApiError(Exception):
    """An error with a message meant for the client."""

    status_code: int = status.HTTP_400_BAD_REQUEST
    message: str = 'Некоректний запит'

    def __init__(self, message: str | None = None) -> None:
        self.message = message or self.message
        super().__init__(self.message)


class BadRequest(ApiError):
    status_code = status.HTTP_400_BAD_REQUEST


class NotAuthenticated(ApiError):
    status_code = status.HTTP_401_UNAUTHORIZED
    message = 'Потрібен вхід в акаунт'


class NotFound(ApiError):
    status_code = status.HTTP_404_NOT_FOUND
    message = 'Не знайдено'


class Conflict(ApiError):
    status_code = status.HTTP_409_CONFLICT


def error_response(status_code: int, message: str) -> JSONResponse:
    return JSONResponse({'error': message}, status_code=status_code, headers={'Cache-Control': 'no-store'})


def validation_message(errors: list[Any]) -> str:
    for error in errors:
        if error.get('type') == 'json_invalid':
            return 'Некоректний JSON'
        field = str(error['loc'][-1]) if len(error.get('loc') or ()) > 1 else ''
        if field in FIELD_MESSAGES:
            return FIELD_MESSAGES[field]
    return GENERIC_VALIDATION_MESSAGE


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_request: Request, exc: ApiError) -> JSONResponse:
        return error_response(exc.status_code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        return error_response(status.HTTP_400_BAD_REQUEST, validation_message(list(exc.errors())))

    @app.exception_handler(StarletteHTTPException)
    async def _http(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        message = 'Не знайдено' if exc.status_code == status.HTTP_404_NOT_FOUND else 'Помилка запиту'
        return error_response(exc.status_code, message)

    @app.exception_handler(Exception)
    async def _unhandled(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception('Unhandled error', exc_info=exc)
        return error_response(status.HTTP_500_INTERNAL_SERVER_ERROR, 'Внутрішня помилка сервера')
