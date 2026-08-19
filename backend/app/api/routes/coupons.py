"""Coupon endpoints: list the public codes, and preview one against a basket.

The preview exists so the cart can say what a code is worth before checkout,
but it is only ever a preview. Checkout revalidates and recomputes from the
server's own prices, because anything the client sends about money is a request
rather than a fact.
"""

from datetime import UTC, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_language
from app.core.database import get_db
from app.core.i18n import translated
from app.models.coupon import Coupon
from app.schemas.coupon import CouponCheckIn, CouponCheckOut, CouponOut
from app.services import coupons as coupons_service

router = APIRouter(prefix="/coupons", tags=["coupons"])


def _serialize(coupon: Coupon, lang: str) -> CouponOut:
    remaining = (
        None
        if coupon.max_redemptions is None
        else max(0, coupon.max_redemptions - coupon.redeemed_count)
    )
    return CouponOut(
        code=coupon.code,
        description=translated(coupon, "description", lang),
        kind=coupon.kind,
        value=float(coupon.value),
        min_subtotal=float(coupon.min_subtotal) if coupon.min_subtotal is not None else None,
        max_discount=float(coupon.max_discount) if coupon.max_discount is not None else None,
        ends_at=coupon.ends_at,
        remaining=remaining,
    )


@router.get("", response_model=list[CouponOut])
async def list_coupons(
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    """The codes this storefront advertises.

    Public on purpose: they are demo codes, printed on the page so a visitor
    has something to type. A real campaign code would have is_public false and
    would never appear here.
    """
    return [_serialize(c, lang) for c in await coupons_service.public_coupons(db)]


@router.post("/check", response_model=CouponCheckOut)
async def check_coupon(
    body: CouponCheckIn,
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    """Preview a code against a basket, without redeeming it."""
    code = coupons_service.normalize_code(body.code)
    coupon = await coupons_service.find(db, code)
    subtotal = Decimal(str(body.subtotal))
    deal_discount = Decimal(str(body.deal_discount))

    try:
        valid = coupons_service.check(coupon, subtotal, datetime.now(UTC))
    except coupons_service.CouponError as exc:
        return CouponCheckOut(
            valid=False,
            code=code,
            reason=exc.reason,
            required_subtotal=float(exc.amount) if exc.amount is not None else None,
        )

    # Coupons come off what deals have already left behind, never the raw
    # subtotal. See services/coupons.py for why that ordering is the rule.
    remaining = max(Decimal("0.00"), subtotal - deal_discount)
    return CouponCheckOut(
        valid=True,
        code=valid.code,
        description=translated(valid, "description", lang),
        discount=float(coupons_service.discount_for(valid, remaining)),
    )
