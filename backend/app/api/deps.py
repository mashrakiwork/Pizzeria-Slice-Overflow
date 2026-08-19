"""Shared API dependencies (authentication and language negotiation)."""

import jwt
from fastapi import Depends, Header, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.i18n import normalize_language, parse_accept_language
from app.core.security import decode_access_token
from app.models.user import User

_bearer = HTTPBearer(auto_error=True)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise unauthorized from None

    user = await db.get(User, user_id)
    if user is None:
        raise unauthorized
    return user


async def get_language(
    lang: str | None = Query(
        default=None,
        description="Language for menu copy, e.g. 'en' or 'he'. Defaults to Accept-Language.",
    ),
    accept_language: str | None = Header(default=None),
) -> str:
    """The language to serve content in.

    An explicit `?lang=` wins over the browser header, because the storefront
    has its own language switch and a visitor who picks Hebrew on an
    English-configured browser means it. The header is the fallback so a first
    visit is already in the right language, and an unrecognised value in either
    resolves to English rather than failing the request.
    """
    if lang:
        return normalize_language(lang)
    return parse_accept_language(accept_language)
