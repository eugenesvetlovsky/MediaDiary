from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict

from app.core.enums import MediaType, CatalogStatus


class CatalogItemResponseS(BaseModel):
    id: int
    media_type: MediaType
    title: str
    description: str | None = None
    image_url: str | None = None
    status: CatalogStatus
    created_by_user_id: int | None = None
    avg_rating: float | None = None
    ratings_count: int
    reviews_count: int

    model_config = ConfigDict(from_attributes=True)


class CatalogListResponseS(BaseModel):
    items: list[CatalogItemResponseS]
    total: int
    limit: int
    offset: int

    model_config = ConfigDict(from_attributes=True)


class CatalogReviewResponseS(BaseModel):
    id: int
    user_id: int
    author_username: str
    rating: int | None = None
    review_text: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CatalogItemDetailResponseS(BaseModel):
    id: int
    media_type: MediaType
    title: str
    description: str | None = None
    image_url: str | None = None
    status: CatalogStatus
    created_by_user_id: int | None = None
    avg_rating: float | None = None
    ratings_count: int
    reviews: list[CatalogReviewResponseS]

    model_config = ConfigDict(from_attributes=True)


class CatalogCreateS(BaseModel):
    media_type: MediaType
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    image_url: str | None = None


class CatalogModerateS(BaseModel):
    media_type: MediaType | None = None
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    image_url: str | None = None
    status: CatalogStatus