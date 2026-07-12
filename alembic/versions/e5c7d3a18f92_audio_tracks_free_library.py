"""audio_tracks becomes a free-form library: name + note only

The situation mapping (track_type / march_type / practice_mode) is dropped;
scoring now lets the assessor pick any track from the library. Existing rows
keep their file and get a display name from content_key (fallback track_type).

Revision ID: e5c7d3a18f92
Revises: d8a2b5e91c47
Create Date: 2026-07-12

"""
import sqlalchemy as sa
from alembic import op

revision = "e5c7d3a18f92"
down_revision = "d8a2b5e91c47"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("audio_tracks", sa.Column("name", sa.String(150), nullable=False, server_default=""))
    op.add_column("audio_tracks", sa.Column("note", sa.String(255), nullable=True))
    op.execute(
        """
        UPDATE audio_tracks
        SET name = CASE WHEN content_key <> '' THEN content_key ELSE track_type END
        """
    )
    op.alter_column("audio_tracks", "name", existing_type=sa.String(150), server_default=None)

    op.drop_constraint("fk_audio_tracks_march_type", "audio_tracks", type_="foreignkey")
    op.drop_column("audio_tracks", "track_type")
    op.drop_column("audio_tracks", "march_type")
    op.drop_column("audio_tracks", "practice_mode")
    op.drop_column("audio_tracks", "content_key")
    op.drop_column("audio_tracks", "is_active")


def downgrade() -> None:
    # Khôi phục cấu trúc cũ ở mức tốt nhất có thể; ánh xạ tình huống gốc đã mất.
    op.add_column("audio_tracks", sa.Column("track_type", sa.String(50), nullable=True))
    op.add_column("audio_tracks", sa.Column("march_type", sa.String(50), nullable=True))
    op.add_column("audio_tracks", sa.Column("practice_mode", sa.Enum("exam", "practice"), nullable=True))
    op.add_column("audio_tracks", sa.Column("content_key", sa.String(100), nullable=False, server_default=""))
    op.add_column("audio_tracks", sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.text("1")))
    op.execute(
        """
        UPDATE audio_tracks
        SET track_type = CONCAT('music_track_', id),
            march_type = (SELECT code FROM march_types ORDER BY sort_order, id LIMIT 1),
            practice_mode = 'exam',
            content_key = name
        """
    )
    op.alter_column("audio_tracks", "track_type", existing_type=sa.String(50), nullable=False)
    op.alter_column("audio_tracks", "march_type", existing_type=sa.String(50), nullable=False)
    op.alter_column("audio_tracks", "practice_mode", existing_type=sa.Enum("exam", "practice"), nullable=False)
    op.create_unique_constraint("uq_audio_tracks_track_type", "audio_tracks", ["track_type"])
    op.create_foreign_key(
        "fk_audio_tracks_march_type", "audio_tracks", "march_types", ["march_type"], ["code"]
    )
    op.drop_column("audio_tracks", "note")
    op.drop_column("audio_tracks", "name")
