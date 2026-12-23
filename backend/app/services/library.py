from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
import re
from sqlalchemy.exc import IntegrityError

from app.core.enums import MediaType, WatchingStatus
from app.models import User
from app.repositories import LibraryRepository, CatalogRepository
from app.schemas import LibraryItemCreateS, LibraryItemUpdateS, LibraryListResponseS
from app.services.catalog import recalculate_catalog_item_stats


async def get_user_library_items(user_id: int,
                                 session: AsyncSession,
                                 media_type: MediaType | None = None,
                                 watching_status: WatchingStatus | None = None,
                                 limit: int = 10,
                                 offset: int = 0) -> LibraryListResponseS:
    items, total = await LibraryRepository.get_user_items(
        user_id, media_type, watching_status, session, limit, offset
    )
    return LibraryListResponseS(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )

def normalize_title(title: str) -> str:
    cleaned = re.sub(r"\s+", " ", title.strip()).lower()
    return cleaned.replace("ё", "е")


async def _sync_library_review(
    catalog_item_id: int,
    user: User,
    publish_review: bool,
    review_text: str | None,
    rating: int | None,
    session: AsyncSession,
) -> None:
    existing_review = await CatalogRepository.get_review_by_item_and_user(
        catalog_item_id, user.id, session
    )
    cleaned_text = review_text.strip() if review_text else ""

    if publish_review and cleaned_text:
        if existing_review is None:
            await CatalogRepository.create_review(
                {
                    "catalog_item_id": catalog_item_id,
                    "user_id": user.id,
                    "author_username": user.username,
                    "rating": rating,
                    "review_text": cleaned_text,
                },
                session,
            )
        else:
            await CatalogRepository.update_review(
                existing_review,
                {
                    "rating": rating,
                    "review_text": cleaned_text,
                },
                session,
            )
    elif existing_review is not None and publish_review is False:
        await CatalogRepository.delete_review(existing_review, session)


async def create_library_item(user: User, data: LibraryItemCreateS, session: AsyncSession):
    normalized_title = normalize_title(data.title)
    catalog_item = await CatalogRepository.get_catalog_item_by_type_and_title(
        data.media_type, normalized_title, session
    )

    if catalog_item is None:
        catalog_data = {
            "media_type": data.media_type,
            "title": re.sub(r"\s+", " ", data.title.strip()),
            "normalized_title": normalized_title,
        }
        catalog_item = await CatalogRepository.create_catalog_item(catalog_data, session)
    else:
        existing = await LibraryRepository.get_library_item_by_user_and_catalog_item(
            user.id, catalog_item.id, session
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Этот фильм или сериал уже добавлен в вашу библиотеку!",
            )

    item_dict = data.model_dump()
    item_dict["user_id"] = user.id
    item_dict["catalog_item_id"] = catalog_item.id

    try:
        library_item = await LibraryRepository.create_library_item(item_dict, session)
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Этот фильм или сериал уже добавлен в вашу библиотеку!",
        )

    if data.publish_review:
        await _sync_library_review(
            catalog_item_id=catalog_item.id,
            user=user,
            publish_review=True,
            review_text=data.review_text,
            rating=data.rating,
            session=session,
        )

    if data.rating is not None or data.publish_review:
        await recalculate_catalog_item_stats(catalog_item.id, session)

    return library_item


async def update_library_item(
    item_id: int,
    user: User,
    update_data: LibraryItemUpdateS,
    session: AsyncSession,
):
    library_item = await LibraryRepository.get_library_item_by_id(item_id, session)
    if library_item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Фильма или сериала с id {item_id} нет!",
        )
    if library_item.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    update_data_dict = update_data.model_dump(exclude_unset=True)
    library_item = await LibraryRepository.update_library_item(
        library_item,
        update_data_dict,
        session,
    )

    catalog_item_id = library_item.catalog_item_id
    should_sync_review = any(
        field in update_data_dict for field in ("publish_review", "review_text", "rating")
    )
    if catalog_item_id is not None and should_sync_review:
        await _sync_library_review(
            catalog_item_id=catalog_item_id,
            user=user,
            publish_review=library_item.publish_review,
            review_text=library_item.review_text,
            rating=library_item.rating,
            session=session,
        )

    if catalog_item_id is not None and ("rating" in update_data_dict or should_sync_review):
        await recalculate_catalog_item_stats(catalog_item_id, session)

    return library_item


async def delete_library_item(item_id: int, user: User, session: AsyncSession):
    library_item = await LibraryRepository.get_library_item_by_id(item_id, session)
    if library_item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Фильма или сериала с id {item_id} нет!",
        )
    if library_item.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN)

    catalog_item_id = library_item.catalog_item_id
    had_published_review = library_item.publish_review
    await LibraryRepository.delete_library_item(library_item, session)

    if catalog_item_id is not None:
        if had_published_review:
            existing_review = await CatalogRepository.get_review_by_item_and_user(
                catalog_item_id, user.id, session
            )
            if existing_review is not None:
                await CatalogRepository.delete_review(existing_review, session)
        await recalculate_catalog_item_stats(catalog_item_id, session)
