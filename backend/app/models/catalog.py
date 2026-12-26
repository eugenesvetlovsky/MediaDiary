from __future__ import annotations

from typing import TYPE_CHECKING
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import datetime, timezone
from sqlalchemy import DateTime, Enum, UniqueConstraint, ForeignKey, String, Text, Enum as SAEnum

from app.core.enums import MediaType
from app.db.base import Base

from app.core.enums import CatalogStatus

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.library import LibraryItem


class CatalogReview(Base):

    __table_args__ = (
        UniqueConstraint(
            "catalog_item_id",
            "user_id",
            name="uq_catalog_reviews_item_user"
        ),
    )

    __tablename__ = 'catalog_reviews'

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, unique=True)
    catalog_item_id: Mapped[int] = mapped_column(ForeignKey('catalog_items.id', ondelete='CASCADE'))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'))
    author_username: Mapped[str] = mapped_column(nullable=False)
    rating: Mapped[int | None] = mapped_column(nullable=True)
    review_text: Mapped[str] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    catalog_item: Mapped[CatalogItem] = relationship(back_populates='catalog_reviews')
    user: Mapped[User] = relationship(back_populates='catalog_reviews')


class CatalogItem(Base):

    __tablename__ = 'catalog_items'

    __table_args__ = (
        UniqueConstraint(
            'media_type',
            'normalized_title',
            name='uq_catalog_items_media_type_normalized_title'
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, unique=True)
    media_type: Mapped[MediaType] = mapped_column(Enum(MediaType, name='media_type'), nullable=False)
    normalized_title: Mapped[str] = mapped_column(nullable=False)
    title: Mapped[str] = mapped_column(nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[CatalogStatus] = mapped_column(
        SAEnum(CatalogStatus, name="catalog_status"),
        default=CatalogStatus.PENDING,
        server_default=CatalogStatus.PENDING.value,
        nullable=False,
    )
    created_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    avg_rating: Mapped[float | None] = mapped_column(nullable=True)
    ratings_count: Mapped[int] = mapped_column(nullable=False, default=0)
    reviews_count: Mapped[int] = mapped_column(nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))



    library_items: Mapped[list[LibraryItem]] = relationship(
        back_populates="catalog_item"
    )

    catalog_reviews: Mapped[list[CatalogReview]] = relationship(
        back_populates="catalog_item", cascade="all, delete-orphan"
    )



