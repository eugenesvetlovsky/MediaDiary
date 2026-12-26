from typing import Any

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.enums import MediaType, WatchingStatus
from app.models import LibraryItem, CatalogItem


class LibraryRepository:

    @classmethod
    async def get_user_items(
        cls,
        user_id: int,
        media_type: MediaType | None,
        status: WatchingStatus | None,
        session: AsyncSession,
        limit: int = 10,
        offset: int = 0,
    ):
        filters = [LibraryItem.user_id == user_id]
        if status:
            filters.append(LibraryItem.status == status)
        if media_type:
            filters.append(CatalogItem.media_type == media_type)

        count_stmt = (
            select(func.count())
            .select_from(LibraryItem)
            .join(CatalogItem, LibraryItem.catalog_item_id == CatalogItem.id)
            .where(*filters)
        )
        total = (await session.execute(count_stmt)).scalar_one()

        stmt = (
            select(LibraryItem)
            .join(CatalogItem, LibraryItem.catalog_item_id == CatalogItem.id)
            .options(selectinload(LibraryItem.catalog_item))
            .where(*filters)
            .order_by(LibraryItem.id.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await session.execute(stmt)
        items = list(result.scalars().all())
        return items, total

    @classmethod
    async def get_ratings_for_catalog_item(cls, catalog_item_id: int, session: AsyncSession):
        response = select(LibraryItem.rating).where(
            LibraryItem.catalog_item_id == catalog_item_id,
            LibraryItem.rating.is_not(None),
        )
        result = await session.execute(response)
        return list(result.scalars().all())

    @classmethod
    async def get_library_item_by_id(cls, item_id: int, session: AsyncSession):
        response = (
            select(LibraryItem)
            .options(selectinload(LibraryItem.catalog_item))
            .where(LibraryItem.id == item_id)
        )
        result = await session.execute(response)
        return result.scalar_one_or_none()

    @classmethod
    async def create_library_item(cls, item_data: dict[str, Any], session: AsyncSession):
        item = LibraryItem(**item_data)
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item

    @classmethod
    async def get_library_item_by_user_and_catalog_item(
        cls,
        user_id: int,
        catalog_item_id: int,
        session: AsyncSession,
    ):
        stmt = select(LibraryItem).where(
            (LibraryItem.user_id == user_id)
            & (LibraryItem.catalog_item_id == catalog_item_id)
        )
        result = await session.execute(stmt)
        return result.scalar_one_or_none()

    @classmethod
    async def update_library_item(
        cls, item: LibraryItem, item_data: dict[str, Any], session: AsyncSession
    ):
        for field, value in item_data.items():
            if hasattr(item, field):
                setattr(item, field, value)
        await session.commit()
        await session.refresh(item)
        return item

    @classmethod
    async def delete_library_item(cls, item: LibraryItem, session: AsyncSession):
        await session.delete(item)
        await session.commit()
        return {"status": "success"}