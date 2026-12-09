"""Register all mapped classes for SQLAlchemy relationship resolution and Alembic."""

from . import ratings, users

__all__ = ['ratings', 'users']
