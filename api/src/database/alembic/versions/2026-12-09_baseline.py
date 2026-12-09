"""Baseline: users, sessions, ratings and ranked team matches.

Revision ID: 001_baseline
Revises:
Create Date: 2026-12-09 22:41:39.012116
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '001_baseline'
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'users',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('username', sa.Text(), nullable=False),
        sa.Column('password_hash', sa.Text(), nullable=False),
        sa.Column('callsign', sa.Text(), nullable=False),
        sa.Column('preferred_world', sa.Text(), server_default='sapper', nullable=False),
        sa.Column('studied_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('mastered_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint(
            "preferred_world IN ('sapper', 'terminal', 'treasure', 'tower', 'bureau', 'alchemist')",
            name=op.f('users_preferred_world_valid_check'),
        ),
        sa.CheckConstraint("username ~ '^[a-z0-9_.-]{3,32}$'", name=op.f('users_username_valid_check')),
        sa.CheckConstraint('char_length(callsign) BETWEEN 2 AND 24', name=op.f('users_callsign_valid_check')),
        sa.CheckConstraint(
            'studied_count >= 0 AND mastered_count >= 0', name=op.f('users_counts_valid_check')
        ),
        sa.PrimaryKeyConstraint('id', name=op.f('users_pkey')),
        sa.UniqueConstraint('username', name=op.f('users_username_key')),
    )
    op.create_table(
        'offline_ratings',
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('callsign', sa.Text(), nullable=False),
        sa.Column('total_score', sa.BigInteger(), server_default='0', nullable=False),
        sa.Column('best_score', sa.Integer(), server_default='0', nullable=False),
        sa.Column('games_played', sa.Integer(), server_default='0', nullable=False),
        sa.Column('total_correct', sa.BigInteger(), server_default='0', nullable=False),
        sa.Column('total_answered', sa.BigInteger(), server_default='0', nullable=False),
        sa.Column('best_streak', sa.Integer(), server_default='0', nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(
            ['user_id'], ['users.id'], name=op.f('offline_ratings_user_id_fkey'), ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('user_id', name=op.f('offline_ratings_pkey')),
    )
    op.create_index(
        'offline_ratings_leaderboard_idx',
        'offline_ratings',
        [sa.literal_column('total_score DESC'), 'user_id'],
        unique=False,
    )
    op.create_table(
        'online_ratings',
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('callsign', sa.Text(), nullable=False),
        sa.Column('rating_points', sa.Integer(), server_default='1000', nullable=False),
        sa.Column('total_online_score', sa.BigInteger(), server_default='0', nullable=False),
        sa.Column('wins', sa.Integer(), server_default='0', nullable=False),
        sa.Column('matches_played', sa.Integer(), server_default='0', nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(
            ['user_id'], ['users.id'], name=op.f('online_ratings_user_id_fkey'), ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('user_id', name=op.f('online_ratings_pkey')),
    )
    op.create_index(
        'online_ratings_leaderboard_idx',
        'online_ratings',
        [sa.literal_column('rating_points DESC'), 'user_id'],
        unique=False,
    )
    op.create_table(
        'sessions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('token_hash', sa.Text(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(
            ['user_id'], ['users.id'], name=op.f('sessions_user_id_fkey'), ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('id', name=op.f('sessions_pkey')),
        sa.UniqueConstraint('token_hash', name=op.f('sessions_token_hash_key')),
    )
    op.create_index(op.f('sessions_user_id_idx'), 'sessions', ['user_id'], unique=False)
    op.create_table(
        'team_matches',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('room_code', sa.Text(), nullable=False),
        sa.Column('world', sa.Text(), nullable=False),
        sa.Column('seed', sa.BigInteger(), nullable=False),
        sa.Column('host_user_id', sa.UUID(), nullable=True),
        sa.Column('winner_team_id', sa.Text(), nullable=False),
        sa.Column('winner_team_name', sa.Text(), nullable=False),
        sa.Column('team_count', sa.Integer(), nullable=False),
        sa.Column('player_count', sa.Integer(), nullable=False),
        sa.Column('top_team_score', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(
            ['host_user_id'], ['users.id'], name=op.f('team_matches_host_user_id_fkey'), ondelete='SET NULL'
        ),
        sa.PrimaryKeyConstraint('id', name=op.f('team_matches_pkey')),
        sa.UniqueConstraint('room_code', 'seed', name=op.f('team_matches_room_code_seed_key')),
    )
    op.create_table(
        'team_match_participants',
        sa.Column('match_id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(
            ['match_id'],
            ['team_matches.id'],
            name=op.f('team_match_participants_match_id_fkey'),
            ondelete='CASCADE',
        ),
        sa.ForeignKeyConstraint(
            ['user_id'], ['users.id'], name=op.f('team_match_participants_user_id_fkey'), ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('match_id', 'user_id', name=op.f('team_match_participants_pkey')),
    )


def downgrade() -> None:
    op.drop_table('team_match_participants')
    op.drop_table('team_matches')
    op.drop_index(op.f('sessions_user_id_idx'), table_name='sessions')
    op.drop_table('sessions')
    op.drop_index('online_ratings_leaderboard_idx', table_name='online_ratings')
    op.drop_table('online_ratings')
    op.drop_index('offline_ratings_leaderboard_idx', table_name='offline_ratings')
    op.drop_table('offline_ratings')
    op.drop_table('users')
