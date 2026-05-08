"""API v1 router – wire all route modules together."""

from fastapi import APIRouter

from app.api.v1.routes import auth, users, products, tenants, ai

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(products.router)
api_router.include_router(tenants.router)
api_router.include_router(ai.router)
