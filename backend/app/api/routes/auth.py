"""Authentication: email/password accounts and phone-OTP guest login."""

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
    OtpRequestIn,
    OtpVerifyIn,
    RegisterIn,
    TokenOut,
    UserOut,
)
from app.services import auth as auth_service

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
    # In dev there is no SMS provider — log the code (and return it) for testing.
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


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    return user
