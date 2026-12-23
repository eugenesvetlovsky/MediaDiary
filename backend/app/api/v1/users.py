from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user
from app.db.database import get_db
from app.models import User
from app.schemas import UserResponseS, UserUpdateS, PublicUserResponseS
from app.services import get_current_user_profile, update_user_profile, get_public_profile

router = APIRouter(
    prefix='/users',
    tags=['Users']
)

@router.get('/me', response_model=UserResponseS)
async def get_me(current_user: User = Depends(get_current_user)):
    profile = await get_current_user_profile(current_user)
    return profile

@router.patch('/me', response_model=UserResponseS)
async def patch_me(data: UserUpdateS,
                   current_user: User = Depends(get_current_user),
                   session: AsyncSession = Depends(get_db)):
    profile = await update_user_profile(current_user, data, session)
    return profile

@router.get('/{user_id}', response_model=PublicUserResponseS)
async def read_public_profile(user_id: int, session: AsyncSession = Depends(get_db)):
    profile = await get_public_profile(user_id, session)
    return profile