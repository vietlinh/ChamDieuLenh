"""march types become a configurable lookup table instead of hard-coded enums

- New table march_types seeded with the two legacy values.
- observation_sessions/criteria/audio_tracks march_type columns switch from
  Enum to VARCHAR(50) with FK to march_types.code.
- criteria 'both' becomes NULL (= applies to every march type), which
  generalizes when new types are added.

Revision ID: d8a2b5e91c47
Revises: c4e91f7d3b26
Create Date: 2026-07-12

"""
import sqlalchemy as sa
from alembic import op

revision = "d8a2b5e91c47"
down_revision = "c4e91f7d3b26"
branch_labels = None
depends_on = None


def upgrade() -> None:
    march_types = op.create_table(
        "march_types",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(50), nullable=False, unique=True),
        sa.Column("label", sa.String(100), nullable=False),
        sa.Column("sort_order", sa.Integer, nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.text("1")),
    )
    op.bulk_insert(
        march_types,
        [
            {"code": "march", "label": "Đi đều", "sort_order": 1, "is_active": True},
            {"code": "attention", "label": "Nghiêm / Nghỉ", "sort_order": 2, "is_active": True},
        ],
    )

    op.alter_column(
        "observation_sessions",
        "march_type",
        type_=sa.String(50),
        existing_type=sa.Enum("march", "attention"),
        existing_nullable=False,
    )
    op.create_foreign_key(
        "fk_sessions_march_type", "observation_sessions", "march_types", ["march_type"], ["code"]
    )

    op.alter_column(
        "criteria",
        "march_type",
        type_=sa.String(50),
        existing_type=sa.Enum("march", "attention", "both"),
        nullable=True,
    )
    op.execute("UPDATE criteria SET march_type = NULL WHERE march_type = 'both'")
    op.create_foreign_key(
        "fk_criteria_march_type", "criteria", "march_types", ["march_type"], ["code"]
    )

    op.alter_column(
        "audio_tracks",
        "march_type",
        type_=sa.String(50),
        existing_type=sa.Enum("march", "attention"),
        existing_nullable=False,
    )
    op.create_foreign_key(
        "fk_audio_tracks_march_type", "audio_tracks", "march_types", ["march_type"], ["code"]
    )


def downgrade() -> None:
    op.drop_constraint("fk_audio_tracks_march_type", "audio_tracks", type_="foreignkey")
    op.alter_column(
        "audio_tracks",
        "march_type",
        type_=sa.Enum("march", "attention"),
        existing_type=sa.String(50),
        existing_nullable=False,
    )

    op.drop_constraint("fk_criteria_march_type", "criteria", type_="foreignkey")
    op.execute("UPDATE criteria SET march_type = 'both' WHERE march_type IS NULL")
    op.alter_column(
        "criteria",
        "march_type",
        type_=sa.Enum("march", "attention", "both"),
        existing_type=sa.String(50),
        nullable=False,
    )

    op.drop_constraint("fk_sessions_march_type", "observation_sessions", type_="foreignkey")
    op.alter_column(
        "observation_sessions",
        "march_type",
        type_=sa.Enum("march", "attention"),
        existing_type=sa.String(50),
        existing_nullable=False,
    )

    op.drop_table("march_types")
