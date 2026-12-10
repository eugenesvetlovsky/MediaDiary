from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime

from app.core.enums import MediaType, WatchingStatus


class LibraryItemCreateS(BaseModel):
    media_type: MediaType
    title: str
    description: str | None = None
    image_url: str | None = None
    status: WatchingStatus = WatchingStatus.PLANNED
    rating: int | None = Field(default=None, ge=1, le=10)
    review_text: str | None = None
    publish_review: bool = False

class LibraryItemUpdateS(BaseModel):
    media_type: MediaType | None = None
    title: str | None = None
    description: str | None = None
    image_url: str | None = None
    status: WatchingStatus | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    review_text: str | None = None
    publish_review: bool | None = None

class LibraryItemResponseS(LibraryItemCreateS):
    id: int
    user_id: int
    catalog_item_id: int | None = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class LibraryListResponseS(BaseModel):
    items: list[LibraryItemResponseS]
    total: int
    limit: int
    offset: int

    model_config = ConfigDict(from_attributes=True)