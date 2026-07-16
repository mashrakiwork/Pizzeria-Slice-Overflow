"""Aggregate API router — every route module is included here."""

from fastapi import APIRouter

from app.api.routes import menu

api_router = APIRouter(prefix="/api")
api_router.include_router(menu.router)
