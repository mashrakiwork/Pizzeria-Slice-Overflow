"""User accounts.

Three kinds share one table:
- Registered users: email + hashed_password (is_guest = False).
- Guest users: phone only, created after phone-OTP verification (is_guest = True).
- Social users: linked to a Google or Apple identity, with no password.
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

    # --- Social sign-in ----------------------------------------------------
    # The provider's own stable user id, which is what an account is keyed on.
    # Not the email: people change the address on a Google account, and Apple
    # can hand out a per-app relay address that differs from the real one.
    oauth_provider: Mapped[str | None] = mapped_column(String(20), index=True, default=None)
    oauth_subject: Mapped[str | None] = mapped_column(String(255), index=True, default=None)
