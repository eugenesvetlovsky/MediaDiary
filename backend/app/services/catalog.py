import re
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import MediaType, CatalogStatus, UserRole
from app.models import User
from app.repositories import CatalogRepository, UserRepository, LibraryRepository
from app.schemas import (
    CatalogListResponseS,
    CatalogReviewResponseS,
    CatalogItemDetailResponseS,
    CatalogCreateS,
    CatalogModerateS,
)


def normalize_title(title: str) -> str:
    cleaned = re.sub(r"\s+", " ", title.strip()).lower()
    return cleaned.replace("ё", "е")


async def get_catalog_items(
    session: AsyncSession,
    media_type: MediaType | None = None,
    search: str | None = None,
    limit: int = 10,
    offset: int = 0,
):
    items, total = await CatalogRepository.get_catalog_items(
        media_type=media_type,
        search=search,
        status=CatalogStatus.APPROVED,
        session=session,
        limit=limit,
        offset=offset,
    )
    return CatalogListResponseS(items=items, total=total, limit=limit, offset=offset)


async def get_pending_catalog_items(
    session: AsyncSession,
    limit: int = 50,
    offset: int = 0,
):
    items, total = await CatalogRepository.get_catalog_items(
        media_type=None,
        search=None,
        status=CatalogStatus.PENDING,
        session=session,
        limit=limit,
        offset=offset,
    )
    return CatalogListResponseS(items=items, total=total, limit=limit, offset=offset)


async def get_catalog_item_detail(item_id: int, session: AsyncSession):
    item = await CatalogRepository.get_catalog_item_by_id(item_id, session)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Фильм/Сериал с id {item_id} не найден!",
        )
    reviews = await CatalogRepository.get_reviews_by_item_id(item_id, session)
    review_schemas: list[CatalogReviewResponseS] = []
    for review in reviews:
        author = await UserRepository.get_user_by_id(review.user_id, session)
        author_username = author.username if author is not None else "unknown"
        review_schemas.append(
            CatalogReviewResponseS(
                id=review.id,
                user_id=review.user_id,
                author_username=author_username,
                rating=review.rating,
                review_text=review.review_text,
                created_at=review.created_at,
            )
        )

    return CatalogItemDetailResponseS(
        id=item.id,
        media_type=item.media_type,
        title=item.title,
        description=item.description,
        image_url=item.image_url,
        status=item.status,
        created_by_user_id=item.created_by_user_id,
        avg_rating=item.avg_rating,
        ratings_count=item.ratings_count,
        reviews=review_schemas,
    )


async def create_catalog_item(
    user: User,
    data: CatalogCreateS,
    session: AsyncSession,
):
    normalized_title = normalize_title(data.title)
    existing = await CatalogRepository.get_catalog_item_by_type_and_title(
        data.media_type, normalized_title, session
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Такой фильм или сериал уже существует в каталоге или на модерации!",
        )

    item_status = (
        CatalogStatus.APPROVED
        if user.role == UserRole.ADMIN
        else CatalogStatus.PENDING
    )

    catalog_data = {
        "media_type": data.media_type,
        "title": re.sub(r"\s+", " ", data.title.strip()),
        "normalized_title": normalized_title,
        "description": data.description.strip() if data.description else None,
        "image_url": data.image_url.strip() if data.image_url else None,
        "status": item_status,
        "created_by_user_id": user.id,
    }
    return await CatalogRepository.create_catalog_item(catalog_data, session)


async def moderate_catalog_item(
    item_id: int,
    data: CatalogModerateS,
    session: AsyncSession,
):
    item = await CatalogRepository.get_catalog_item_by_id(item_id, session)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Запись с id {item_id} не найдена!",
        )

    update_dict = data.model_dump(exclude_unset=True)
    if "title" in update_dict and update_dict["title"] is not None:
        clean_title = re.sub(r"\s+", " ", update_dict["title"].strip())
        update_dict["title"] = clean_title
        update_dict["normalized_title"] = normalize_title(clean_title)

    return await CatalogRepository.update_catalog_item(item, update_dict, session)


async def recalculate_catalog_item_stats(catalog_item_id: int, session: AsyncSession):
    item = await CatalogRepository.get_catalog_item_by_id(catalog_item_id, session)
    if item is None:
        return

    reviews = await CatalogRepository.get_reviews_by_item_id(catalog_item_id, session)
    reviews_count = len(reviews)

    ratings = await LibraryRepository.get_ratings_for_catalog_item(catalog_item_id, session)
    ratings_count = len(ratings)
    avg_rating = round(sum(ratings) / ratings_count, 2) if ratings_count > 0 else None

    await CatalogRepository.update_catalog_item(
        item,
        {
            "reviews_count": reviews_count,
            "avg_rating": avg_rating,
            "ratings_count": ratings_count,
        },
        session,
    )