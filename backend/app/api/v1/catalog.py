from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, require_admin
from app.core.enums import MediaType
from app.db.database import get_db
from app.models import User
from app.schemas import (
    CatalogListResponseS,
    CatalogItemDetailResponseS,
    CatalogItemResponseS,
    CatalogCreateS,
    CatalogModerateS,
)
from app.services import (
    get_catalog_items,
    get_catalog_item_detail,
    get_pending_catalog_items,
    create_catalog_item,
    moderate_catalog_item,
)

router = APIRouter(
    prefix='/catalog',
    tags=['Catalog']
)


@router.get('/', response_model=CatalogListResponseS)
async def get_catalog(
    media_type: MediaType | None = None,
    search: str | None = None,
    limit: int = Query(10, ge=1, le=100),
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(get_db),
):
    return await get_catalog_items(session, media_type, search, limit, offset)


@router.get('/pending', response_model=CatalogListResponseS)
async def get_pending_catalog(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return await get_pending_catalog_items(session, limit, offset)


@router.post('/', status_code=status.HTTP_201_CREATED, response_model=CatalogItemResponseS)
async def add_catalog_item(
    data: CatalogCreateS,
    session: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await create_catalog_item(current_user, data, session)


@router.patch('/{item_id}/moderate', response_model=CatalogItemResponseS)
async def moderate_item(
    item_id: int,
    data: CatalogModerateS,
    session: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return await moderate_catalog_item(item_id, data, session)


@router.get('/{item_id}', response_model=CatalogItemDetailResponseS)
async def get_catalog_item(item_id: int, session: AsyncSession = Depends(get_db)):
    return await get_catalog_item_detail(item_id, session)