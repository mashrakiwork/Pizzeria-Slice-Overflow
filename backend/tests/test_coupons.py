"""Coupons, and specifically how they compose with deals.

The interaction is the part worth testing. A coupon that discounts the raw
subtotal on a basket that deals already reduced hands out more than either
offer promised, so these lock in the ordering: deals price the lines, then at
most one coupon comes off what is left.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from app.models.coupon import Coupon, CouponKind
from app.services import coupons as svc
from tests.test_orders import DELIVERY, _auth_header


def _coupon(**kwargs) -> Coupon:
    now = datetime.now(UTC)
    defaults = dict(
        code="TEST",
        description="",
        kind=CouponKind.percent,
        value=Decimal("10"),
        starts_at=now - timedelta(hours=1),
        ends_at=now + timedelta(hours=1),
        redeemed_count=0,
    )
    return Coupon(**{**defaults, **kwargs})


# --- the discount itself ---------------------------------------------------


def test_percentage_comes_off_the_remainder_not_the_subtotal():
    """The rule that keeps coupons and deals from compounding.

    A $100 basket with $40 of deal discounts owes $60. A 10% coupon is worth
    $6, not $10, because $10 would be a share of money already discounted.
    """
    coupon = _coupon(kind=CouponKind.percent, value=Decimal("10"))
    assert svc.discount_for(coupon, Decimal("60.00")) == Decimal("6.00")


def test_percentage_is_capped_when_a_ceiling_is_set():
    """An uncapped percentage on a large order is an unbounded liability."""
    coupon = _coupon(kind=CouponKind.percent, value=Decimal("10"), max_discount=Decimal("6.00"))
    assert svc.discount_for(coupon, Decimal("40.00")) == Decimal("4.00")
    assert svc.discount_for(coupon, Decimal("200.00")) == Decimal("6.00")


def test_a_fixed_coupon_never_exceeds_what_is_still_owed():
    """$5 off a $3 balance is $3, not $5.

    Otherwise the surplus would eat into the delivery fee, and a large enough
    coupon would turn an order into a refund.
    """
    coupon = _coupon(kind=CouponKind.fixed, value=Decimal("5.00"))
    assert svc.discount_for(coupon, Decimal("3.00")) == Decimal("3.00")
    assert svc.discount_for(coupon, Decimal("20.00")) == Decimal("5.00")


def test_nothing_is_discounted_when_deals_already_cleared_the_balance():
    coupon = _coupon(kind=CouponKind.fixed, value=Decimal("5.00"))
    assert svc.discount_for(coupon, Decimal("0.00")) == Decimal("0.00")


# --- validity --------------------------------------------------------------


def test_an_unknown_code_is_rejected():
    with pytest.raises(svc.CouponError) as exc:
        svc.check(None, Decimal("50"))
    assert exc.value.reason == "invalid"


def test_an_expired_code_is_rejected():
    now = datetime.now(UTC)
    coupon = _coupon(starts_at=now - timedelta(days=5), ends_at=now - timedelta(days=1))
    with pytest.raises(svc.CouponError) as exc:
        svc.check(coupon, Decimal("50"))
    assert exc.value.reason == "expired"


def test_a_fully_redeemed_code_is_rejected():
    coupon = _coupon(max_redemptions=2, redeemed_count=2)
    with pytest.raises(svc.CouponError) as exc:
        svc.check(coupon, Decimal("50"))
    assert exc.value.reason == "exhausted"


def test_a_minimum_reports_the_basket_still_needed():
    coupon = _coupon(min_subtotal=Decimal("30.00"))
    with pytest.raises(svc.CouponError) as exc:
        svc.check(coupon, Decimal("20.00"))
    assert exc.value.reason == "minimum"
    assert exc.value.amount == Decimal("30.00")


def test_codes_are_matched_regardless_of_case():
    assert svc.normalize_code(" slice10 ") == "SLICE10"


# --- through the API -------------------------------------------------------


async def test_public_coupons_are_listed(client):
    r = await client.get("/api/coupons")
    assert r.status_code == 200
    codes = {c["code"] for c in r.json()}
    assert codes == {"SLICE10", "FIVEOFF"}


async def test_check_previews_the_discount_against_the_remainder(client):
    r = await client.post(
        "/api/coupons/check",
        json={"code": "slice10", "subtotal": 100.0, "deal_discount": 40.0},
    )
    body = r.json()
    assert body["valid"] is True
    # 10% of the $60 still owed, not of the $100 subtotal.
    assert body["discount"] == 6.0


async def test_check_reports_why_a_code_does_not_apply(client):
    r = await client.post("/api/coupons/check", json={"code": "FIVEOFF", "subtotal": 10.0})
    body = r.json()
    assert body["valid"] is False
    assert body["reason"] == "minimum"
    assert body["required_subtotal"] == 30.0


async def test_checkout_applies_a_coupon_after_deals(client):
    """End to end: the order records the code and the arithmetic adds up."""
    headers = await _auth_header(client)
    body = {
        # 4 x $9.90 = $39.60. Margherita has an active 20% deal in the fixtures.
        "items": [{"slug": "margherita", "quantity": 4}],
        "delivery": DELIVERY,
        "coupon_code": "SLICE10",
    }
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]

    assert order["subtotal"] == 39.60
    assert order["discount"] == 7.92  # 20% deal
    # 10% of the 31.68 still owed, under the $6 cap.
    assert order["coupon_code"] == "SLICE10"
    assert order["coupon_discount"] == 3.17
    assert order["total"] == round(39.60 - 7.92 - 3.17 + 2.50, 2)


async def test_checkout_rejects_a_coupon_below_its_minimum(client):
    headers = await _auth_header(client)
    body = {
        "items": [{"slug": "margherita", "quantity": 1}],
        "delivery": DELIVERY,
        "coupon_code": "FIVEOFF",
    }
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 422
    assert "minimum" in r.json()["detail"]


async def test_an_order_without_a_coupon_records_none(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "margherita", "quantity": 1}], "delivery": DELIVERY}
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]

    assert order["coupon_code"] is None
    assert order["coupon_discount"] == 0
