"""Coupon codes.

A coupon and a deal look similar and behave differently, which is exactly why
they are separate tables rather than one with a nullable `code`:

* A **deal** is discovered. It applies to matching lines automatically, and the
  engine picks the single best one per line (see services/deals.py).
* A **coupon** is presented. It applies once, to the basket as a whole, and
  only because the customer typed it in.

Keeping them apart is what makes the interaction between them describable in
one sentence: deals price the lines, then at most one coupon comes off what is
left. See services/coupons.py.
"""

from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import DateTime, Numeric, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.mixins import TimestampMixin


class CouponKind(StrEnum):
    percent = "percent"
    fixed = "fixed"


class Coupon(Base, TimestampMixin):
    __tablename__ = "coupons"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Stored uppercase and looked up uppercase, so "welcome10" and "WELCOME10"
    # are the same coupon. Nobody types a promo code with the shift key held.
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    description: Mapped[str] = mapped_column(String(200), default="")
    description_he: Mapped[str | None] = mapped_column(String(200), nullable=True, default=None)

    kind: Mapped[CouponKind] = mapped_column(SAEnum(CouponKind, name="coupon_kind"))
    #: Percentage points when kind is percent, base-currency amount when fixed.
    value: Mapped[Decimal] = mapped_column(Numeric(8, 2))

    #: Basket the order must reach before the code is accepted, pre-discount.
    min_subtotal: Mapped[Decimal | None] = mapped_column(
        Numeric(8, 2), nullable=True, default=None
    )
    #: Ceiling on a percentage coupon, so "20% off" cannot become an unbounded
    #: liability on a very large order. Ignored for fixed-amount coupons.
    max_discount: Mapped[Decimal | None] = mapped_column(
        Numeric(8, 2), nullable=True, default=None
    )

    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    #: Total redemptions allowed across all customers. None means unlimited.
    max_redemptions: Mapped[int | None] = mapped_column(nullable=True, default=None)
    redeemed_count: Mapped[int] = mapped_column(default=0)

    #: Whether to show the code on the coupons panel. The two demo codes are
    #: listed, a real campaign code would not be.
    is_public: Mapped[bool] = mapped_column(default=False)
