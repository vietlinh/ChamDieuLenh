"""drop phase from criteria and audio_tracks: barem and audio library no longer split by phase

Revision ID: c4e91f7d3b26
Revises: b7d2e94c1a08
Create Date: 2026-07-12

"""
import sqlalchemy as sa
from alembic import op

revision = "c4e91f7d3b26"
down_revision = "b7d2e94c1a08"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column("criteria", "phase")

    # Music tracks were keyed per phase (music_{march}_{phase}_{mode}); collapse to
    # one track per situation (music_{march}_{mode}), keeping the oldest row.
    op.execute(
        """
        DELETE t1 FROM audio_tracks t1
        JOIN audio_tracks t2
          ON t1.track_type <> 'command'
         AND t2.track_type <> 'command'
         AND t1.march_type = t2.march_type
         AND t1.practice_mode = t2.practice_mode
         AND t2.id < t1.id
        """
    )
    op.execute(
        """
        UPDATE audio_tracks
        SET track_type = CONCAT('music_', march_type, '_', practice_mode)
        WHERE track_type <> 'command'
        """
    )
    op.drop_column("audio_tracks", "phase")


def downgrade() -> None:
    op.add_column(
        "criteria",
        sa.Column("phase", sa.Enum("local", "global"), nullable=False, server_default="local"),
    )
    op.add_column(
        "audio_tracks",
        sa.Column("phase", sa.Enum("local", "global"), nullable=False, server_default="local"),
    )
    op.execute(
        """
        UPDATE audio_tracks
        SET track_type = CONCAT('music_', march_type, '_local_', practice_mode)
        WHERE track_type <> 'command'
        """
    )
