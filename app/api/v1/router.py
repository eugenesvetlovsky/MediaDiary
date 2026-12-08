from fastapi import APIRouter

from app.api.v1.health import health_router

router = APIRouter(
    prefix='/api/v1',
)

router.include_router(health_router)