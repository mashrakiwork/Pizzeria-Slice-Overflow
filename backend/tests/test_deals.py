"""Tests for the deals engine — service logic and API behaviour."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.models.deal import Deal
from app.services import deals as svc


def _deal(start_offset_h: int, end_offset_h: int, pct: int = 20) -> Deal:
    now = datetime.now(UTC)
    return Deal(
        title="x", description="", discount_percent=pct,
        starts_at=now + timedelta(hours=start_offset_h),
        ends_at=now + timedelta(hours=end_offset_h),
    )


# --- unit tests for the service ---

def test_is_active_within_window():
    assert svc.is_active(_deal(-1, 1)) is True


def test_is_active_false_before_and_after():
    assert svc.is_active(_deal(1, 2)) is False    # upcoming
    assert svc.is_active(_deal(-2, -1)) is False   # expired


def test_seconds_remaining_none_when_inactive():
    assert svc.seconds_remaining(_deal(-2, -1)) is None


def test_seconds_remaining_positive_when_active():
    remaining = svc.seconds_remaining(_deal(-1, 1))
    assert 3500 < remaining <= 3600


def test_discounted_price_rounds_to_cents():
    assert svc.discounted_price(Decimal("13.50"), 20) == Decimal("10.80")
    assert svc.discounted_price(Decimal("9.99"), 15) == Decimal("8.49")


# --- API tests ---

async def test_active_only_by_default(client):
    r = await client.get("/api/deals")
    assert r.status_code == 200
    titles = [d["title"] for d in r.json()]
    assert titles == ["Active Deal"]  # featured, and the only active one


async def test_include_inactive_returns_all(client):
    r = await client.get("/api/deals", params={"include_inactive": True})
    titles = {d["title"] for d in r.json()}
    assert titles == {"Active Deal", "Expired Deal", "Upcoming Deal"}


async def test_active_deal_has_countdown_and_discounted_product(client):
    r = await client.get("/api/deals")
    deal = r.json()[0]
    assert deal["is_active"] is True
    assert deal["seconds_remaining"] > 0
    assert deal["product"]["discounted_price"] == 7.92  # 9.90 - 20%
