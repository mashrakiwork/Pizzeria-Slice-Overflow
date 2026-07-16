"""One-time codes for phone-number (guest) login.

In dev the code is written to the server log instead of being texted (no SMS
provider), but the full request/verify/expiry lifecycle is real and DB-backed.
"""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.mixins import TimestampMixin


class PhoneOtp(Base, TimestampMixin):
    __tablename__ = "phone_otps"

    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(32), index=True)
    code: Mapped[str] = mapped_column(String(6))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    consumed: Mapped[bool] = mapped_column(Boolean, default=False)
