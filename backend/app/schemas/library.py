from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict

from app.core.enums import MediaType, WatchingStatus


class LibraryItemCreateS(BaseModel):
    catalog_item_id: int
    status: WatchingStatus = WatchingStatus.PLANNED
    rating: int | None = Field(default=None, ge=1, le=10)
    review_text: str | None = None
    publish_review: bool = False


class LibraryItemUpdateS(BaseModel):
    status: WatchingStatus | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    review_text: str | None = None
    publish_review: bool | None = None


class LibraryItemResponseS(BaseModel):
    id: int
    user_id: int
    catalog_item_id: int
    media_type: MediaType
    title: str
    description: str | None = None
    image_url: str | None = None
    status: WatchingStatus
    rating: int | None = None
    review_text: str | None = None
    publish_review: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LibraryListResponseS(BaseModel):
    items: list[LibraryItemResponseS]
    total: int
    limit: int
    offset: int

    model_config = ConfigDict(from_attributes=True)