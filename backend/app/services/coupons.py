"""Coupon validation and redemption.

**How a coupon interacts with deals**, which is the only genuinely interesting
question here:

    subtotal            sum of the line totals
    deal discount       best single deal per line, never stacked
    coupon discount     at most one coupon, applied to (subtotal - deals)
    total               subtotal - deals - coupon + delivery

Two rules keep that from being abusable.

**One coupon.** Not "the best of several", not "all of them": one. Codes are
handed out for different reasons to different people, and a customer holding
two of them is not entitled to both.

**A coupon discounts the remainder, not the subtotal.** This is the rule that
matters. Applying "20% off" to the pre-deal subtotal on a basket that already
took 15% off every pizza produces a combined discount larger than either offer
promised, and on a deep enough deal it can drive the line below zero. Taking
20% of what is actually still owed cannot, and it means the two mechanisms
compose predictably however generous either becomes.

The discount is also floored at the remaining balance, so a fixed-amount coupon
worth more than the food can never pay for the delivery fee or turn an order
into a refund.
"""

from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.coupon import Coupon, CouponKind

_CENTS = Decimal("0.01")


class CouponError(ValueError):
    """A coupon that cannot be applied, with a reason code the UI can translate."""

    def __init__(self, reason: str, *, amount: Decimal | None = None):
        super().__init__(reason)
        #: One of: invalid, expired, exhausted, minimum.
        self.reason = reason
        #: For "minimum", the basket the customer still has to reach.
        self.amount = amount


def normalize_code(code: str | None) -> str:
    return (code or "").strip().upper()


async def find(db: AsyncSession, code: str) -> Coupon | None:
    """Look a code up, case-insensitively."""
    normalized = normalize_code(code)
    if not normalized:
        return None
    result = await db.execute(select(Coupon).where(func.upper(Coupon.code) == normalized))
    return result.scalar_one_or_none()


def is_live(coupon: Coupon, now: datetime | None = None) -> bool:
    """Whether the code is inside its window and has redemptions left."""
    now = now or datetime.now(UTC)
    return _within_window(coupon, now) and not _exhausted(coupon)


def _within_window(coupon: Coupon, now: datetime) -> bool:
    starts = _as_utc(coupon.starts_at)
    ends = _as_utc(coupon.ends_at)
    return starts <= now <= ends


def _exhausted(coupon: Coupon) -> bool:
    return coupon.max_redemptions is not None and coupon.redeemed_count >= coupon.max_redemptions


def _as_utc(value: datetime) -> datetime:
    """SQLite hands back naive datetimes even for timezone-aware columns."""
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def check(coupon: Coupon | None, subtotal: Decimal, now: datetime | None = None) -> Coupon:
    """Assert a coupon is usable on this basket, or raise CouponError."""
    now = now or datetime.now(UTC)
    if coupon is None:
        raise CouponError("invalid")
    if not _within_window(coupon, now):
        raise CouponError("expired")
    if _exhausted(coupon):
        raise CouponError("exhausted")
    if coupon.min_subtotal is not None and subtotal < coupon.min_subtotal:
        raise CouponError("minimum", amount=coupon.min_subtotal)
    return coupon


def discount_for(coupon: Coupon, remaining: Decimal) -> Decimal:
    """What the coupon takes off a balance that deals have already reduced.

    `remaining` is subtotal minus deal discounts, never the raw subtotal. The
    result is capped at `remaining`, so the discount can never exceed the value
    of the food and cannot eat into delivery.
    """
    if remaining <= 0:
        return Decimal("0.00")

    if coupon.kind == CouponKind.percent:
        raw = remaining * coupon.value / Decimal(100)
        if coupon.max_discount is not None:
            raw = min(raw, coupon.max_discount)
    else:
        raw = coupon.value

    capped = min(raw, remaining)
    return capped.quantize(_CENTS, rounding=ROUND_HALF_UP)


async def public_coupons(db: AsyncSession, now: datetime | None = None) -> list[Coupon]:
    """The codes the storefront advertises, live ones first."""
    now = now or datetime.now(UTC)
    result = await db.execute(select(Coupon).where(Coupon.is_public.is_(True)).order_by(Coupon.id))
    return [c for c in result.scalars() if is_live(c, now)]


def redeem(coupon: Coupon) -> None:
    """Count a redemption. Called once, when the order is created."""
    coupon.redeemed_count += 1
