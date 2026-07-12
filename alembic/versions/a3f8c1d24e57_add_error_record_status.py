"""add error_records.status for confirm/dismiss workflow

Revision ID: a3f8c1d24e57
Revises: 61f001e726b2
Create Date: 2026-07-11

"""
import sqlalchemy as sa
from alembic import op

revision = "a3f8c1d24e57"
down_revision = "61f001e726b2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Existing records were deducted at creation time, so backfill as 'confirmed'.
    op.add_column(
        "error_records",
        sa.Column(
            "status",
            sa.Enum("pending", "confirmed", "dismissed"),
            nullable=False,
            server_default="confirmed",
        ),
    )


def downgrade() -> None:
    op.drop_column("error_records", "status")
