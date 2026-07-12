"""session_videos: full-session recording, one video per observation session

Revision ID: f1b9c4e72a35
Revises: e5c7d3a18f92
Create Date: 2026-07-12

"""
import sqlalchemy as sa
from alembic import op

revision = "f1b9c4e72a35"
down_revision = "e5c7d3a18f92"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "session_videos",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "session_id",
            sa.Integer,
            sa.ForeignKey("observation_sessions.id"),
            nullable=False,
            unique=True,
        ),
        sa.Column("video_path", sa.String(255), nullable=False),
        sa.Column("duration_seconds", sa.Float, nullable=True),
        sa.Column("file_size_mb", sa.Numeric(8, 2), nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )


def downgrade() -> None:
    op.drop_table("session_videos")
