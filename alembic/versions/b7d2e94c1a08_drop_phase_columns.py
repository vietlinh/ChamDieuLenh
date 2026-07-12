"""drop phase columns: single-pass scoring, no more local/global phases in a session

Revision ID: b7d2e94c1a08
Revises: a3f8c1d24e57
Create Date: 2026-07-12

"""
import sqlalchemy as sa
from alembic import op

revision = "b7d2e94c1a08"
down_revision = "a3f8c1d24e57"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column("observation_sessions", "phase")
    op.drop_column("error_records", "phase")


def downgrade() -> None:
    op.add_column(
        "observation_sessions",
        sa.Column(
            "phase",
            sa.Enum("local", "global", "done", "aborted"),
            nullable=False,
            server_default="local",
        ),
    )
    op.add_column(
        "error_records",
        sa.Column(
            "phase",
            sa.Enum("local", "global"),
            nullable=False,
            server_default="local",
        ),
    )
