from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.core.enums import MediaType
from app.db.database import get_db
from app.models import User
from app.schemas import CatalogListResponseS, CatalogItemDetailResponseS, CatalogReviewResponseS, CatalogReviewCreateS, \
    CatalogReviewUpdateS
from app.services import get_catalog_items, get_catalog_item_detail, create_review, update_review, delete_review

router = APIRouter(
    prefix='/catalog',
    tags=['Catalog']
)

@router.get('/', response_model=CatalogListResponseS)
async def get_catalog(media_type: MediaType | None = None,
                      search: str | None = None,
                      limit: int = Query(10, ge=1, le=100),
                      offset: int = Query(0, ge=0),
                      session: AsyncSession = Depends(get_db)):
    items = await get_catalog_items(session, media_type, search, limit, offset)
    return items

@router.get('/{item_id}', response_model=CatalogItemDetailResponseS)
async def get_catalog_item(item_id: int, session: AsyncSession = Depends(get_db)):
    item = await get_catalog_item_detail(item_id, session)
    return item

@router.post('/{item_id}/reviews', status_code=status.HTTP_201_CREATED, response_model=CatalogReviewResponseS)
async def add_review(item_id: int,
                     review_data: CatalogReviewCreateS,
                     current_user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_db)):
    review = await create_review(item_id, current_user, review_data, session)
    return review

@router.patch('/{item_id}/reviews', response_model=CatalogReviewResponseS)
async def patch_review(item_id: int,
                     review_data: CatalogReviewUpdateS,
                     current_user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_db)):
    review = await update_review(item_id, current_user, review_data, session)
    return review

@router.delete('/{item_id}/reviews', status_code=status.HTTP_204_NO_CONTENT)
async def delete_item_review(item_id: int,
                     current_user: User = Depends(get_current_user),
                     session: AsyncSession = Depends(get_db)):
    await delete_review(item_id, current_user, session)
    return None