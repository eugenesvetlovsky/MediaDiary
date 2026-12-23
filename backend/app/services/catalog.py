from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import MediaType
from app.repositories import CatalogRepository, UserRepository, LibraryRepository
from app.schemas import CatalogListResponseS, CatalogReviewResponseS, CatalogItemDetailResponseS, CatalogReviewCreateS, \
    CatalogReviewUpdateS


async def get_catalog_items(session: AsyncSession,
                            media_type: MediaType | None = None,
                            search: str | None = None,
                            limit: int = 10,
                            offset: int = 0):
    items, total = await CatalogRepository.get_catalog_items(media_type, search, session, limit, offset)
    return CatalogListResponseS(items=items, total=total, limit=limit, offset=offset)

async def get_catalog_item_detail(item_id: int, session: AsyncSession):
    item = await CatalogRepository.get_catalog_item_by_id(item_id, session)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Фильм/Сериал с id {item_id} не найден!'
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
                created_at=review.created_at
            )
        )

    return CatalogItemDetailResponseS(
        id=item.id,
        media_type=item.media_type,
        title=item.title,
        description=item.description,
        image_url=item.image_url,
        avg_rating=item.avg_rating,
        ratings_count=item.ratings_count,
        reviews=review_schemas
    )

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
            'reviews_count': reviews_count,
            'avg_rating': avg_rating,
            'ratings_count': ratings_count
        },
    session
    )


# Временно убрано в процессе разработки

# async def create_review(item_id: int,
#                         user: User,
#                         review_data: CatalogReviewCreateS,
#                         session: AsyncSession):
#     item = await CatalogRepository.get_catalog_item_by_id(item_id, session)
#     if item is None:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail=f'Фильм/Сериал с id {item_id} не найден!'
#         )
#     existing_review = await CatalogRepository.get_review_by_item_and_user(item.id, user.id, session)
#     if existing_review is not None:
#         raise HTTPException(
#             status_code=status.HTTP_409_CONFLICT,
#             detail="Вы уже оставили рецензию на этот тайтл",
#         )
#     payload = review_data.model_dump()
#     payload['user_id'] = user.id
#     payload['catalog_item_id'] = item.id
#     payload['author_username'] = user.username
#     review = await CatalogRepository.create_review(payload, session)
#     await recalculate_catalog_item_stats(item.id, session)
#     return review
#
# async def update_review(
#     item_id: int,
#     user: User,
#     review_data: CatalogReviewUpdateS,
#     session: AsyncSession,
# ):
#     review = await CatalogRepository.get_review_by_item_and_user(
#         item_id, user.id, session
#     )
#
#     if review is None:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail="Ваша рецензия на этот тайтл не найдена!",
#         )
#
#     update_dict = review_data.model_dump(exclude_unset=True)
#     review = await CatalogRepository.update_review(review, update_dict, session)
#
#     if "rating" in update_dict:
#         await recalculate_catalog_item_stats(item_id, session)
#
#     return review
#
# async def delete_review(item_id: int,
#                         user: User,
#                         session: AsyncSession):
#     review = await CatalogRepository.get_review_by_item_and_user(item_id, user.id, session)
#
#     if review is None:
#         raise HTTPException(
#             status_code=status.HTTP_404_NOT_FOUND,
#             detail="Ваша рецензия на этот тайтл не найдена!"
#         )
#
#     await CatalogRepository.delete_review(review, session)
#     await recalculate_catalog_item_stats(item_id, session)
