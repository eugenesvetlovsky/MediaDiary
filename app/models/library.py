from __future__ import annotations
from typing import TYPE_CHECKING
from sqlalchemy import ForeignKey, Enum, CheckConstraint, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import datetime, timezone
from sqlalchemy import DateTime

from app.core.enums import MediaType, WatchingStatus
from app.db.base import Base

if TYPE_CHECKING:
    from app.models.catalog import CatalogItem
    from app.models.user import User


class LibraryItem(Base):

    __table_args__ = (
        CheckConstraint(
            "rating >= 1 AND rating <= 10",
            name="ck_library_items_rating_range",
        ),
        UniqueConstraint(
            'user_id', 'catalog_item_id', name='uq_user_catalog_item'
        )
    )

    __tablename__ = 'library_items'

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, unique=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'))
    catalog_item_id: Mapped[int | None] = mapped_column(ForeignKey('catalog_items.id'), nullable=True)
    media_type: Mapped[MediaType] = mapped_column(Enum(MediaType, name='media_type'), nullable=False)
    title: Mapped[str] = mapped_column(nullable=False)
    description: Mapped[str | None] = mapped_column(nullable=True)
    image_url: Mapped[str | None] = mapped_column(nullable=True)
    status: Mapped[WatchingStatus] = mapped_column(Enum(WatchingStatus, name='watching_status'), nullable=False,
                                                   default=WatchingStatus.PLANNED)
    rating: Mapped[int | None] = mapped_column(nullable=True)
    review_text: Mapped[str | None] = mapped_column(nullable=True)
    publish_review: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user: Mapped[User] = relationship(back_populates='library_items')
    catalog_item: Mapped[CatalogItem | None] = relationship(back_populates='library_items')