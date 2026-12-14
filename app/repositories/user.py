from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User


class UserRepository:

    @classmethod
    async def get_user_by_id(cls, user_id: int, session: AsyncSession):
        response = select(User).where(User.id == user_id)
        result = await session.execute(response)
        user = result.scalar_one_or_none()
        return user

    @classmethod
    async def get_user_by_email(cls, email: str, session: AsyncSession):
        response = select(User).where(User.email == email)
        result = await session.execute(response)
        user = result.scalar_one_or_none()
        return user

    @classmethod
    async def get_user_by_username(cls, username: str, session: AsyncSession):
        response = select(User).where(User.username == username)
        result = await session.execute(response)
        user = result.scalar_one_or_none()
        return user

    @classmethod
    async def create_user(cls, user_data: dict[str, Any], session: AsyncSession):
        user = User(**user_data)
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user

    @classmethod
    async def update_user_profile(cls, user: User, user_data: dict[str, Any], session: AsyncSession):
        for field, value in user_data.items():
            if hasattr(user, field):
                setattr(user, field, value)
        await session.commit()
        await session.refresh(user)
        return user


