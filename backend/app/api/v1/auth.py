from fastapi import APIRouter, status, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.schemas import UserResponseS, RegisterRequestS, TokenResponseS, LoginRequestS
from app.services import register_user, authenticate_user

router = APIRouter(
    prefix='/auth',
    tags=['Auth']
)

@router.post('/register', status_code=status.HTTP_201_CREATED, response_model=UserResponseS)
async def register(data: RegisterRequestS, session: AsyncSession = Depends(get_db)):
    user = await register_user(data, session)
    return user

@router.post('/login', status_code=status.HTTP_200_OK, response_model=TokenResponseS)
async def login(data: LoginRequestS, session: AsyncSession = Depends(get_db)):
    token = await authenticate_user(data, session)
    return token