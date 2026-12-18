from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User
from app.repositories import UserRepository
from app.schemas import UserUpdateS


async def get_current_user_profile(user: User) -> User:
    return user


async def get_public_profile(user_id: int, session: AsyncSession) -> User:
    user = await UserRepository.get_user_by_id(user_id, session)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Пользователь с id {user_id} не найден!'
        )
    return user

async def update_user_profile(user: User, update_data: UserUpdateS, session: AsyncSession):
    if update_data.username is not None:
        existing_user = await UserRepository.get_user_by_username(update_data.username, session)
        if existing_user is not None and existing_user.id != user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail='Пользователь с таким именем уже существует'
            )
    return await UserRepository.update_user_profile(user, update_data.model_dump(exclude_unset=True), session)
