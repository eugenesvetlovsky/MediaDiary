from typing import Any

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import MediaType
from app.models import CatalogItem, CatalogReview


class CatalogRepository:

    @classmethod
    async def get_catalog_item_by_id(cls, item_id: int, session: AsyncSession):
        response = select(CatalogItem).where(CatalogItem.id == item_id)
        result = await session.execute(response)
        item = result.scalar_one_or_none()
        return item

    @classmethod
    async def get_catalog_items(cls,
                             media_type: MediaType | None,
                             search: str | None,
                             session: AsyncSession,
                             limit: int = 10,
                             offset: int  = 0):
        filters = []
        if search:
            pattern =f'%{search}%'
            filters.append(CatalogItem.normalized_title.ilike(pattern))
        if media_type:
            filters.append(CatalogItem.media_type == media_type)

        count_stmt = select(func.count()).select_from(CatalogItem).where(*filters)
        total = (await session.execute(count_stmt)).scalar_one()

        stmt = (
            select(CatalogItem)
            .where(*filters)
            .order_by(CatalogItem.id.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await session.execute(stmt)
        items = list(result.scalars().all())
        return items, total

    @classmethod
    async def create_catalog_item(cls, item_data: dict[str, Any], session: AsyncSession):
        item = CatalogItem(**item_data)
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item

    @classmethod
    async def update_catalog_item(cls, item: CatalogItem, item_data: dict[str, Any], session: AsyncSession):
        for field, value in item_data.items():
            if hasattr(item, field):
                setattr(item, field, value)
        await session.commit()
        await session.refresh(item)
        return item

    @classmethod
    async def delete_catalog_item(cls, item: CatalogItem, session: AsyncSession):
        await session.delete(item)
        await session.commit()
        return {"status": "success"}

    @classmethod
    async def get_catalog_item_by_type_and_title(cls,
                                                 media_type: MediaType,
                                                 normalized_title: str,
                                                 session: AsyncSession):
        response = select(CatalogItem).where(
            (CatalogItem.media_type == media_type) & (CatalogItem.normalized_title == normalized_title))
        result = await session.execute(response)
        item = result.scalar_one_or_none()
        return item

    @classmethod
    async def get_reviews_by_item_id(cls, item_id: int, session: AsyncSession):
        response = select(CatalogReview).where(CatalogReview.catalog_item_id == item_id)
        result = await session.execute(response)
        reviews = result.scalars().all()
        return reviews

    @classmethod
    async def get_review_by_item_and_user(cls, catalog_item_id: int, user_id: int, session: AsyncSession):
        response = select(CatalogReview).where(
            (CatalogReview.catalog_item_id == catalog_item_id)
            & (CatalogReview.user_id == user_id)
        )
        result = await session.execute(response)
        review = result.scalar_one_or_none()
        return review

    @classmethod
    async def create_review(cls, review_data: dict[str, Any], session: AsyncSession):
        item = CatalogReview(**review_data)
        session.add(item)
        await session.commit()
        await session.refresh(item)
        return item

    @classmethod
    async def update_review(cls, review: CatalogReview, review_data: dict[str, Any], session: AsyncSession):
        for field, value in review_data.items():
            if hasattr(review, field):
                setattr(review, field, value)
        await session.commit()
        await session.refresh(review)
        return review

    @classmethod
    async def delete_review(cls, review: CatalogReview, session: AsyncSession):
        await session.delete(review)
        await session.commit()
        return {"status": "success"}
