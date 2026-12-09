# syntax=docker/dockerfile:1.7
# One Python project: HTTP API, accounts/ratings in Postgres and the live team-game WebSocket.
FROM python:3.14-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app

FROM base AS uv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /bin/uv

# Keep dependencies outside the bind-mounted /app in development.
FROM uv AS dev
ENV UV_PROJECT_ENVIRONMENT=/opt/venv UV_CACHE_DIR=/tmp/uv-cache \
    PATH=/opt/venv/bin:$PATH PYTHONPATH=/app ALEMBIC_CONFIG=/app/alembic.ini
RUN groupadd --gid 1000 app && useradd --uid 1000 --gid app --create-home app \
    && mkdir -p /opt/venv && chown app:app /opt/venv /app
USER app
COPY --chown=app:app pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/tmp/uv-cache,uid=1000,gid=1000 uv sync --frozen
EXPOSE 4100
CMD ["uvicorn", "--factory", "src.main:create_app", "--reload", "--reload-dir", "/app/src", "--host", "0.0.0.0", "--port", "4100"]

FROM uv AS build
ENV UV_COMPILE_BYTECODE=1 UV_PROJECT_ENVIRONMENT=/app/.venv
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev

FROM base AS api
ENV PATH=/app/.venv/bin:$PATH PYTHONPATH=/app ALEMBIC_CONFIG=/app/alembic.ini API_PORT=4100
RUN groupadd --gid 1000 app && useradd --uid 1000 --gid app --home /app app
COPY --from=build --chown=app:app /app/.venv /app/.venv
COPY --chown=app:app src src
COPY --chown=app:app alembic.ini ./
USER app
EXPOSE 4100
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"API_PORT\"]}/api/health', timeout=2)" || exit 1
CMD ["sh", "-c", "exec uvicorn --factory src.main:create_app --host 0.0.0.0 --port ${API_PORT} --proxy-headers --forwarded-allow-ips='*' --no-server-header"]
