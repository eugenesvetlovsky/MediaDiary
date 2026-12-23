from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime

from app.core.enums import MediaType, WatchingStatus


class CatalogItemResponseS(BaseModel):
    id: int
    media_type: MediaType
    title: str
    description: str | None = None
    image_url: str | None = None
    avg_rating: float | None = None
    ratings_count: int
    reviews_count: int

    model_config = ConfigDict(from_attributes=True)

class CatalogListResponseS(BaseModel):
    items: list[CatalogItemResponseS]
    total: int
    limit: int
    offset:int

    model_config = ConfigDict(from_attributes=True)

class CatalogReviewCreateS(BaseModel):
    review_text: str = Field(..., min_length=1, max_length=5000)
    rating: int | None = Field(default=None, ge=1, le=10)


class CatalogReviewUpdateS(BaseModel):
    review_text: str | None = Field(default=None, min_length=1, max_length=5000)
    rating: int | None = Field(default=None, ge=1, le=10)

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
    avg_rating: float | None = None
    ratings_count: int
    reviews: list[CatalogReviewResponseS]

    model_config = ConfigDict(from_attributes=True)