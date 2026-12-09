"""Player accounts and their login sessions."""

from datetime import datetime
from uuid import UUID, uuid7

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from src.database.core import Base
from src.database.types import DEFAULT_WORLD, WORLDS


class User(Base):
    __tablename__ = 'users'
    __table_args__ = (
        CheckConstraint(r"username ~ '^[a-z0-9_.-]{3,32}$'", name='username_valid'),
        CheckConstraint('char_length(callsign) BETWEEN 2 AND 24', name='callsign_valid'),
        CheckConstraint(
            'preferred_world IN (' + ', '.join(f"'{w}'" for w in WORLDS) + ')', name='preferred_world_valid'
        ),
        CheckConstraint('studied_count >= 0 AND mastered_count >= 0', name='counts_valid'),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid7)
    # Always stored lowercase, so the plain unique constraint is case-insensitive.
    username: Mapped[str] = mapped_column(Text, unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    callsign: Mapped[str] = mapped_column(Text)
    preferred_world: Mapped[str] = mapped_column(Text, default=DEFAULT_WORLD, server_default=DEFAULT_WORLD)
    studied_count: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    mastered_count: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class UserSession(Base):
    __tablename__ = 'sessions'

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid7)
    # SHA-256 hex of the cookie token; the token itself is never stored.
    token_hash: Mapped[str] = mapped_column(Text, unique=True)
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
