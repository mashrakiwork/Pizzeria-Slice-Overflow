"""Coupon payloads."""

from pydantic import BaseModel

from app.models.coupon import CouponKind
from app.schemas.common import UtcDatetime


class CouponOut(BaseModel):
    """A coupon the storefront advertises."""

    code: str
    description: str
    kind: CouponKind
    #: Percentage points when kind is percent, a base-currency amount when fixed.
    value: float
    min_subtotal: float | None
    max_discount: float | None
    ends_at: UtcDatetime
    #: Redemptions left, or None when unlimited. Shown so a nearly-spent demo
    #: code does not look broken when it stops working.
    remaining: int | None


class CouponCheckIn(BaseModel):
    code: str
    #: The basket to test the code against, in the base currency.
    subtotal: float = 0
    #: Deal discounts already applied, so the preview matches what checkout
    #: will actually take off (coupons discount the remainder, not the subtotal).
    deal_discount: float = 0


class CouponCheckOut(BaseModel):
    """Whether a code applies, and what it would be worth."""

    valid: bool
    code: str
    #: Present when valid.
    description: str = ""
    discount: float = 0
    #: Present when not valid: one of invalid, expired, exhausted, minimum.
    reason: str | None = None
    #: For "minimum", the basket the customer still has to reach.
    required_subtotal: float | None = None
