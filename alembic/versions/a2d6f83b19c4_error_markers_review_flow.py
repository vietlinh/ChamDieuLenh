"""error_records: mốc lỗi chưa gán tiêu chí + offset theo video bài thi

Người chấm bấm phím ghi mốc lỗi lúc quan sát (chưa biết tiêu chí), sau khi thi xong
mới review và gán barem. Vì vậy criterion_id/category phải cho phép NULL và cần lưu
offset_seconds (giây tính từ lúc bắt đầu quay) để tua lại đúng khoảnh khắc.

Revision ID: a2d6f83b19c4
Revises: f1b9c4e72a35
Create Date: 2026-08-04

"""
import sqlalchemy as sa
from alembic import op

revision = "a2d6f83b19c4"
down_revision = "f1b9c4e72a35"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("error_records", "criterion_id", existing_type=sa.Integer(), nullable=True)
    op.alter_column("error_records", "category", existing_type=sa.String(50), nullable=True)
    op.alter_column(
        "error_records",
        "deduction",
        existing_type=sa.Numeric(5, 2),
        nullable=False,
        server_default=sa.text("0"),
    )
    op.add_column("error_records", sa.Column("offset_seconds", sa.Float, nullable=True))


def downgrade() -> None:
    # Các mốc lỗi chưa gán tiêu chí không biểu diễn được ở schema cũ (NOT NULL) → xoá.
    op.execute("DELETE FROM snapshot_evidences WHERE error_record_id IN (SELECT id FROM error_records WHERE criterion_id IS NULL)")
    op.execute("DELETE FROM video_evidences WHERE error_record_id IN (SELECT id FROM error_records WHERE criterion_id IS NULL)")
    op.execute("DELETE FROM error_records WHERE criterion_id IS NULL")
    op.execute("UPDATE error_records SET category = '' WHERE category IS NULL")

    op.drop_column("error_records", "offset_seconds")
    op.alter_column("error_records", "category", existing_type=sa.String(50), nullable=False)
    op.alter_column("error_records", "criterion_id", existing_type=sa.Integer(), nullable=False)
