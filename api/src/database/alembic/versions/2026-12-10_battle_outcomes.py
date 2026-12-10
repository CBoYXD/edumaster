"""Battle outcomes: match format and per-seat result columns, all nullable so existing rows stay valid.

Revision ID: 002_battle_outcomes
Revises: 001_baseline
Create Date: 2026-12-10 09:00:00.000000

Additive only. Existing users, sessions, offline and online ratings and legacy team-match rows are untouched.
Downgrade drops the new columns and the format check. Battle matches have no world, so downgrade stores the
placeholder 'sapper' in `team_matches.world` before restoring its NOT NULL constraint.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = '002_battle_outcomes'
down_revision: str | Sequence[str] | None = '001_baseline'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column('team_matches', 'world', existing_type=sa.Text(), nullable=True)
    op.add_column('team_matches', sa.Column('format', sa.Text(), nullable=True))
    op.create_check_constraint(
        op.f('team_matches_format_valid_check'),
        'team_matches',
        "format IS NULL OR format IN ('duel', 'team2v2')",
    )
    op.add_column('team_match_participants', sa.Column('team_id', sa.Text(), nullable=True))
    op.add_column('team_match_participants', sa.Column('callsign', sa.Text(), nullable=True))
    op.add_column('team_match_participants', sa.Column('score', sa.Integer(), nullable=True))
    op.add_column('team_match_participants', sa.Column('rating_delta', sa.Integer(), nullable=True))
    op.add_column('team_match_participants', sa.Column('rating_after', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('team_match_participants', 'rating_after')
    op.drop_column('team_match_participants', 'rating_delta')
    op.drop_column('team_match_participants', 'score')
    op.drop_column('team_match_participants', 'callsign')
    op.drop_column('team_match_participants', 'team_id')
    op.drop_constraint(op.f('team_matches_format_valid_check'), 'team_matches', type_='check')
    op.drop_column('team_matches', 'format')
    op.execute("UPDATE team_matches SET world = 'sapper' WHERE world IS NULL")
    op.alter_column('team_matches', 'world', existing_type=sa.Text(), nullable=False)
