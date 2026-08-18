"""Phone-OTP lifecycle: generate, persist, and verify one-time codes."""

import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.otp import PhoneOtp

OTP_TTL_MINUTES = 5


def generate_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


async def create_otp(db: AsyncSession, phone: str) -> str:
    """Create and persist a fresh OTP for a phone number, returning the code."""
    code = generate_code()
    db.add(
        PhoneOtp(
            phone=phone,
            code=code,
            expires_at=datetime.now(UTC) + timedelta(minutes=OTP_TTL_MINUTES),
        )
    )
    await db.flush()
    return code


async def verify_otp(db: AsyncSession, phone: str, code: str) -> bool:
    """Consume the most recent matching, unexpired, unused OTP. Returns success."""
    stmt = (
        select(PhoneOtp)
        .where(
            PhoneOtp.phone == phone,
            PhoneOtp.code == code,
            PhoneOtp.consumed.is_(False),
        )
        .order_by(PhoneOtp.id.desc())
    )
    otp = (await db.execute(stmt)).scalars().first()
    if otp is None:
        return False

    # SQLite returns naive datetimes. Treat them as UTC for comparison.
    expires = otp.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=UTC)
    if expires < datetime.now(UTC):
        return False

    otp.consumed = True
    return True
