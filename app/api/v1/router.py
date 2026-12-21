from fastapi import APIRouter

from app.api.v1.health import health_router
from app.api.v1.auth import router as auth_router
from app.api.v1.library import router as library_router
from app.api.v1.catalog import router as catalog_router
from app.api.v1.users import router as users_router

api_router = APIRouter(
    prefix='/v1',
)

api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(library_router)
api_router.include_router(catalog_router)
api_router.include_router(users_router)