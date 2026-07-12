from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class MarchType(Base):
    """Danh mục loại động tác điều lệnh, cấu hình được trên phần mềm.

    `code` là khóa nghiệp vụ bất biến: sessions/criteria/audio_tracks tham chiếu
    qua FK tới cột này và tên file nhạc được sinh từ nó, nên chỉ cho sửa nhãn.
    """

    __tablename__ = "march_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
