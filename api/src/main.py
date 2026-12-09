import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from src.auth.router import router as auth_router
from src.config import get_settings
from src.database.core import create_engine_and_sessionmaker
from src.exceptions import register_exception_handlers
from src.leaderboards.router import router as leaderboards_router
from src.ratings.router import router as ratings_router
from src.system.router import router as system_router
from src.team.router import router as team_router
from src.team.ws import router as team_ws_router
from src.users.router import router as users_router

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    engine, sessionmaker = create_engine_and_sessionmaker(get_settings().database_url)
    app.state.sessionmaker = sessionmaker
    try:
        yield
    finally:
        await engine.dispose()


def create_app() -> FastAPI:
    app = FastAPI(
        title='Формуларіум API',
        lifespan=lifespan,
        docs_url='/api/docs',
        openapi_url='/api/openapi.json',
    )
    register_exception_handlers(app)

    api = APIRouter(prefix='/api')
    for router in (
        system_router,
        auth_router,
        users_router,
        ratings_router,
        leaderboards_router,
        team_router,
    ):
        api.include_router(router)
    app.include_router(api)
    app.include_router(team_ws_router)
    return app
