"""Authentication: email/password accounts, phone-OTP guests, and social sign-in."""

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import (
    LoginIn,
    OAuthIn,
    OtpRequestIn,
    OtpVerifyIn,
    RegisterIn,
    TokenOut,
    UserOut,
)
from app.services import auth as auth_service
from app.services import oauth

logger = logging.getLogger("app.auth")
router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterIn, db: AsyncSession = Depends(get_db)):
    existing = (
        await db.execute(select(User).where(User.email == body.email))
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    user = User(
        email=body.email,
        hashed_password=hash_password(body.password),
        full_name=body.full_name,
        is_guest=False,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/login", response_model=TokenOut)
async def login(body: LoginIn, db: AsyncSession = Depends(get_db)):
    user = (
        await db.execute(select(User).where(User.email == body.email))
    ).scalar_one_or_none()
    if user is None or not user.hashed_password or not verify_password(
        body.password, user.hashed_password
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/guest/request-otp")
async def request_otp(body: OtpRequestIn, db: AsyncSession = Depends(get_db)):
    code = await auth_service.create_otp(db, body.phone)
    await db.commit()
    # In dev there is no SMS provider, log the code (and return it) for testing.
    logger.info("OTP for %s is %s", body.phone, code)
    response: dict[str, str] = {"detail": "Verification code sent"}
    if settings.environment != "prod":
        response["dev_code"] = code
    return response


@router.post("/guest/verify-otp", response_model=TokenOut)
async def verify_otp(body: OtpVerifyIn, db: AsyncSession = Depends(get_db)):
    if not await auth_service.verify_otp(db, body.phone, body.code):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired code")

    user = (
        await db.execute(select(User).where(User.phone == body.phone))
    ).scalar_one_or_none()
    if user is None:
        user = User(phone=body.phone, is_guest=True)
        db.add(user)
    await db.commit()
    await db.refresh(user)
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/oauth", response_model=TokenOut)
async def oauth_sign_in(body: OAuthIn, db: AsyncSession = Depends(get_db)):
    """Sign in with Google or Apple.

    The account is keyed on (provider, subject) rather than on the email
    address, because that pair is the only stable identifier: a Google account
    can change its address, and Apple can issue a per-app relay address that is
    not the user's real one.

    An existing password account with the same address is *linked* rather than
    duplicated, so signing in with Google after registering by email lands on
    the same orders instead of a second empty account. That is safe only
    because the provider has already verified ownership of the address.
    """
    try:
        identity = oauth.verify(body.provider, body.credential)
    except oauth.OAuthError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from exc

    user = (
        await db.execute(
            select(User).where(
                User.oauth_provider == identity.provider,
                User.oauth_subject == identity.subject,
            )
        )
    ).scalar_one_or_none()

    if user is None and identity.email:
        user = (
            await db.execute(select(User).where(User.email == identity.email))
        ).scalar_one_or_none()
        if user is not None:
            user.oauth_provider = identity.provider
            user.oauth_subject = identity.subject

    if user is None:
        user = User(
            email=identity.email,
            full_name=identity.full_name,
            is_guest=False,
            oauth_provider=identity.provider,
            oauth_subject=identity.subject,
        )
        db.add(user)

    await db.commit()
    await db.refresh(user)
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.get("/providers")
async def sign_in_providers():
    """Which social providers are wired to real credentials.

    The storefront labels its buttons from this, so a demo deployment says so
    on the button instead of pretending to be talking to Google.
    """
    return {"providers": oauth.available()}


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    return user
