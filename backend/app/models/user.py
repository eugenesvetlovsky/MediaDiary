from __future__ import annotations
from typing import TYPE_CHECKING
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import datetime, timezone
from sqlalchemy import DateTime
from sqlalchemy import Enum as SAEnum

from app.db.base import Base

from app.core.enums import UserRole

if TYPE_CHECKING:
    from app.models.catalog import CatalogReview
    from app.models.library import LibraryItem

class User(Base):

    __tablename__ = 'users'

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, unique=True)
    username: Mapped[str] = mapped_column(unique=True, nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role"),
        default=UserRole.USER,
        server_default=UserRole.USER.value,
        nullable=False,
    )
    email: Mapped[str] = mapped_column(unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(unique=False)
    bio: Mapped[str | None] = mapped_column(nullable=True)
    is_library_public: Mapped[bool] = mapped_column(nullable=False, default=False)
    default_share_reviews: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    library_items: Mapped[list[LibraryItem]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

    catalog_reviews: Mapped[list[CatalogReview]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )