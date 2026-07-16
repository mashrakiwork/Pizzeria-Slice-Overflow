"""User accounts.

Two kinds share one table:
- Registered users: email + hashed_password (is_guest = False).
- Guest users: phone only, created after phone-OTP verification (is_guest = True).
"""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.mixins import TimestampMixin


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, default=None)
    phone: Mapped[str | None] = mapped_column(String(32), unique=True, index=True, default=None)
    hashed_password: Mapped[str | None] = mapped_column(String(255), default=None)
    full_name: Mapped[str] = mapped_column(String(120), default="")
    is_guest: Mapped[bool] = mapped_column(default=False)
