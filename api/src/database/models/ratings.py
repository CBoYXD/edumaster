"""Offline and online ratings and finished ranked team matches."""

from datetime import datetime
from uuid import UUID, uuid7

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column

from src.database.core import Base


class OfflineRating(Base):
    __tablename__ = 'offline_ratings'
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
    callsign: Mapped[str] = mapped_column(Text)
    total_score: Mapped[int] = mapped_column(BigInteger, default=0, server_default='0')
    best_score: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    games_played: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    total_correct: Mapped[int] = mapped_column(BigInteger, default=0, server_default='0')
    total_answered: Mapped[int] = mapped_column(BigInteger, default=0, server_default='0')
    best_streak: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


Index('offline_ratings_leaderboard_idx', OfflineRating.total_score.desc(), OfflineRating.user_id)


class OnlineRating(Base):
    __tablename__ = 'online_ratings'
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
    callsign: Mapped[str] = mapped_column(Text)
    rating_points: Mapped[int] = mapped_column(Integer, default=1000, server_default='1000')
    total_online_score: Mapped[int] = mapped_column(BigInteger, default=0, server_default='0')
    wins: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    matches_played: Mapped[int] = mapped_column(Integer, default=0, server_default='0')
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


Index('online_ratings_leaderboard_idx', OnlineRating.rating_points.desc(), OnlineRating.user_id)


class TeamMatch(Base):
    __tablename__ = 'team_matches'
    # A room code and seed identify one played match, which makes recording idempotent.
    __table_args__ = (
        UniqueConstraint('room_code', 'seed'),
        CheckConstraint("format IS NULL OR format IN ('duel', 'team2v2')", name='format_valid'),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid7)
    room_code: Mapped[str] = mapped_column(Text)
    # Legacy team-room rows carry a world; battles have none and store NULL.
    world: Mapped[str | None] = mapped_column(Text, nullable=True)
    # 'duel' or 'team2v2' for battles; NULL for rows written before battles had formats.
    format: Mapped[str | None] = mapped_column(Text, nullable=True)
    seed: Mapped[int] = mapped_column(BigInteger)
    host_user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('users.id', ondelete='SET NULL')
    )
    # 'draw' for a draw.
    winner_team_id: Mapped[str] = mapped_column(Text)
    winner_team_name: Mapped[str] = mapped_column(Text)
    team_count: Mapped[int] = mapped_column(Integer)
    player_count: Mapped[int] = mapped_column(Integer)
    top_team_score: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class TeamMatchParticipant(Base):
    __tablename__ = 'team_match_participants'

    match_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('team_matches.id', ondelete='CASCADE'), primary_key=True
    )
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True
    )
    # Battle outcome per seat; NULL on legacy rows.
    team_id: Mapped[str | None] = mapped_column(Text, nullable=True)
    callsign: Mapped[str | None] = mapped_column(Text, nullable=True)
    score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rating_delta: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rating_after: Mapped[int | None] = mapped_column(Integer, nullable=True)
