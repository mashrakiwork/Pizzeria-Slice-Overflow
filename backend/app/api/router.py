"""Aggregate API router — every route module is included here."""

from fastapi import APIRouter

from app.api.routes import deals, menu

api_router = APIRouter(prefix="/api")
api_router.include_router(menu.router)
api_router.include_router(deals.router)
