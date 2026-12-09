"""Test-only FastAPI app: the database-backed routers, exception handlers and a sessionmaker."""

from fastapi import APIRouter, FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.auth.router import router as auth_router
from src.exceptions import register_exception_handlers
from src.leaderboards.router import router as leaderboards_router
from src.ratings.router import router as ratings_router
from src.users.router import router as users_router


def create_test_app(sessionmaker: async_sessionmaker[AsyncSession]) -> FastAPI:
    app = FastAPI()
    app.state.sessionmaker = sessionmaker
    register_exception_handlers(app)
    api = APIRouter(prefix='/api')
    for router in (auth_router, users_router, ratings_router, leaderboards_router):
        api.include_router(router)
    app.include_router(api)
    return app
