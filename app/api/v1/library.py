from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.core.enums import MediaType, WatchingStatus
from app.db.database import get_db
from app.models import User
from app.schemas import LibraryListResponseS, LibraryItemResponseS, LibraryItemCreateS, LibraryItemUpdateS
from app.services import get_user_library_items, create_library_item, update_library_item, delete_library_item

router = APIRouter(
    prefix='/library',
    tags=['Library']
)

@router.get('/', response_model=LibraryListResponseS)
async def get_library_items(media_type: MediaType | None = None,
                      watching_status: WatchingStatus| None = None,
                      limit: int = Query(10, ge=1, le=100),
                      offset: int = Query(0, ge=0),
                      session: AsyncSession = Depends(get_db),
                      current_user: User = Depends(get_current_user)):
    items = await get_user_library_items(current_user.id,
                                        session,
                                        media_type,
                                        watching_status,
                                        limit,
                                        offset)
    return items

@router.post('/', status_code=status.HTTP_201_CREATED, response_model=LibraryItemResponseS)
async def add_library_item(data: LibraryItemCreateS,
                           session: AsyncSession = Depends(get_db),
                           current_user: User = Depends(get_current_user)):
    item = await create_library_item(current_user, data, session)
    return item

@router.patch('/{item_id}', response_model=LibraryItemResponseS)
async def patch_library_item(item_id: int,
                             data: LibraryItemUpdateS,
                             session: AsyncSession = Depends(get_db),
                             current_user: User = Depends(get_current_user)):
    item = await update_library_item(item_id, current_user, data, session)
    return item

@router.delete('/{item_id}', status_code=status.HTTP_204_NO_CONTENT)
async def delete_lib_item(item_id: int,
                          session: AsyncSession = Depends(get_db),
                          current_user: User = Depends(get_current_user)):
    await delete_library_item(item_id, current_user, session)
    return None