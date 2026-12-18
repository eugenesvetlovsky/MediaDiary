from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password, verify_password, create_access_token
from app.repositories import UserRepository
from app.schemas import RegisterRequestS, LoginRequestS, TokenResponseS


async def register_user(data: RegisterRequestS, session: AsyncSession):

    user = await UserRepository.get_user_by_email(data.email, session)
    if user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail='Пользователь с такой почтой уже есть'
        )

    user = await UserRepository.get_user_by_username(data.username, session)
    if user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail='Пользователь с таким именем уже есть'
        )

    user_data = data.model_dump(exclude={'password'})
    user_data['password_hash'] = hash_password(data.password)

    return await UserRepository.create_user(user_data, session)

async def authenticate_user(data: LoginRequestS, session: AsyncSession):

    user = await UserRepository.get_user_by_email(data.email, session)
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Неверный email или пароль',
            headers={'WWW-Authenticate': 'Bearer'}
        )

    token = create_access_token(str(user.id))
    return TokenResponseS(access_token=token)

