"""Tests for the deals engine, service logic and API behaviour."""

import random
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.models.deal import Deal
from app.services import deals as svc

DELIVERY = {"name": "Test Customer", "phone": "+10000000000", "address": "12 Basil Street"}


def _deal(start_offset_h: int, end_offset_h: int, pct: int = 20, **kwargs) -> Deal:
    now = datetime.now(UTC)
    return Deal(
        title="x", description="", discount_percent=pct,
        starts_at=now + timedelta(hours=start_offset_h),
        ends_at=now + timedelta(hours=end_offset_h),
        **kwargs,
    )


def _at_hour(hour: int) -> datetime:
    return datetime.now(UTC).replace(hour=hour, minute=30, second=0, microsecond=0)


async def _auth_header(client, email="buyer@example.com"):
    r = await client.post(
        "/api/auth/register", json={"email": email, "password": "supersecret"}
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


# --- campaign windows -----------------------------------------------------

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


# --- daypart windows ------------------------------------------------------

def test_deal_without_a_daypart_runs_all_day():
    deal = _deal(-1, 24)
    assert all(svc.in_daypart(deal, _at_hour(h)) for h in range(24))


def test_daypart_window_opens_and_closes():
    lunch = _deal(-1, 24, daypart_start_hour=11, daypart_end_hour=15)
    assert svc.in_daypart(lunch, _at_hour(11)) is True
    assert svc.in_daypart(lunch, _at_hour(14)) is True
    assert svc.in_daypart(lunch, _at_hour(15)) is False  # end hour is exclusive
    assert svc.in_daypart(lunch, _at_hour(9)) is False


def test_daypart_window_can_wrap_past_midnight():
    late = _deal(-1, 24, daypart_start_hour=21, daypart_end_hour=2)
    assert svc.in_daypart(late, _at_hour(23)) is True
    assert svc.in_daypart(late, _at_hour(1)) is True
    assert svc.in_daypart(late, _at_hour(3)) is False
    assert svc.in_daypart(late, _at_hour(15)) is False


def test_deal_outside_its_daypart_is_not_active():
    """A live campaign still goes dark outside its hours.

    The window spans a full day either side of now on purpose: _at_hour picks a
    fixed hour of *today*, so a campaign starting an hour ago would sit after
    that hour whenever the suite runs in the afternoon, and the test would pass
    or fail depending on the time of day rather than on the daypart logic.
    """
    lunch = _deal(-24, 24, daypart_start_hour=11, daypart_end_hour=15)
    assert svc.is_active(lunch, _at_hour(12)) is True
    assert svc.is_active(lunch, _at_hour(18)) is False


def test_countdown_stops_at_the_end_of_todays_daypart_not_the_campaign():
    """The timer must never promise more time than the customer really has."""
    lunch = _deal(-24, 24 * 5, daypart_start_hour=11, daypart_end_hour=15)
    remaining = svc.seconds_remaining(lunch, _at_hour(14))
    assert remaining == 30 * 60  # 14:30 -> 15:00, not five days


# --- unlock conditions ----------------------------------------------------

def test_minimum_spend_gates_the_offer():
    deal = _deal(-1, 1, min_subtotal=Decimal("40.00"))
    assert svc.unlocked_by(deal, Decimal("39.99")) is False
    assert svc.unlocked_by(deal, Decimal("40.00")) is True


def test_minimum_quantity_gates_the_offer():
    deal = _deal(-1, 1, min_quantity=2)
    assert svc.unlocked_by(deal, Decimal("999"), quantity=1) is False
    assert svc.unlocked_by(deal, Decimal("0"), quantity=2) is True




# --- one deal per line ----------------------------------------------------

class _Product:
    """Stand-in for a Product, since selection only reads these two fields."""

    def __init__(self, product_id=1, category_id=1):
        self.id = product_id
        self.category_id = category_id


def test_overlapping_quantity_tiers_never_combine():
    """Three pizzas takes the 15% rung, not 10% + 15%.

    The bundles are tiers of one ladder. A basket that satisfies both is not
    entitled to both, which is the whole reason selection happens per line
    rather than by summing everything applicable.
    """
    pair = _deal(-1, 1, pct=10, category_id=1, min_quantity=2)
    pair.id = 1
    trio = _deal(-1, 1, pct=15, category_id=1, min_quantity=3)
    trio.id = 2

    # Both unlocked by a three-pizza basket.
    assert svc.unlocked_by(pair, Decimal("45"), quantity=3) is True
    assert svc.unlocked_by(trio, Decimal("45"), quantity=3) is True

    best = svc.best_deal_for(_Product(), [pair, trio], Decimal("45.00"))
    assert best is trio
    assert svc.line_discount(Decimal("45.00"), best.discount_percent) == Decimal("6.75")


def test_only_the_satisfied_tier_applies():
    """Two pizzas cannot reach for the three-pizza rung."""
    pair = _deal(-1, 1, pct=10, category_id=1, min_quantity=2)
    pair.id = 1
    trio = _deal(-1, 1, pct=15, category_id=1, min_quantity=3)
    trio.id = 2
    unlocked = [d for d in (pair, trio) if svc.unlocked_by(d, Decimal("30"), quantity=2)]

    assert unlocked == [pair]
    assert svc.best_deal_for(_Product(), unlocked, Decimal("30.00")) is pair


def test_selection_ranks_by_money_saved_not_headline_percent():
    """"Better" means saves more. With percentages the two agree; the ordering
    is written in terms of savings so it still holds when they stop agreeing."""
    small = _deal(-1, 1, pct=25, category_id=1)
    small.id = 1
    large = _deal(-1, 1, pct=30, category_id=1)
    large.id = 2

    best = svc.best_deal_for(_Product(), [small, large], Decimal("40.00"))
    assert best is large
    assert svc.line_discount(Decimal("40.00"), best.discount_percent) == Decimal("12.00")


def test_selection_is_deterministic_when_two_offers_tie():
    """Equal offers must not price differently depending on row order."""
    first = _deal(-1, 1, pct=20, category_id=1)
    first.id = 7
    second = _deal(-1, 1, pct=20, category_id=1)
    second.id = 9

    assert svc.best_deal_for(_Product(), [first, second], Decimal("20.00")) is first
    assert svc.best_deal_for(_Product(), [second, first], Decimal("20.00")) is first


def test_a_product_offer_beats_a_weaker_category_offer_on_that_product():
    product_deal = _deal(-1, 1, pct=25, product_id=1)
    product_deal.id = 1
    category_deal = _deal(-1, 1, pct=15, category_id=1)
    category_deal.id = 2

    best = svc.best_deal_for(_Product(), [product_deal, category_deal], Decimal("20"))
    assert best is product_deal


def test_an_offer_that_matches_nothing_yields_no_discount():
    other_category = _deal(-1, 1, pct=50, category_id=99)
    assert svc.best_deal_for(_Product(category_id=1), [other_category], Decimal("20")) is None


# --- rerolling the schedule -----------------------------------------------

def test_reroll_makes_most_deals_live_again():
    now = datetime.now(UTC)
    deals = [_deal(-100, -50) for _ in range(6)]
    for i, d in enumerate(deals):
        d.id = i + 1

    svc.reroll_schedule(deals, now, random.Random(1))

    assert sum(svc.is_active(d, now) for d in deals) == 4
    # ...and one is still upcoming, one still just expired, so the page keeps
    # showing that offers come and go.
    assert sum(svc._as_utc(d.starts_at) > now for d in deals) == 1
    assert sum(svc._as_utc(d.ends_at) < now for d in deals) == 1


def test_reroll_opens_a_daypart_around_now():
    now = datetime.now(UTC)
    deal = _deal(-100, -50, daypart_start_hour=11, daypart_end_hour=15)
    deal.id = 1

    svc.reroll_schedule([deal, _deal(-1, 1)], now, random.Random(2))

    assert svc.in_daypart(deal, now) is True
    assert (deal.daypart_end_hour - deal.daypart_start_hour) % 24 == 4  # same length


def test_reroll_never_adds_or_drops_an_offer():
    deals = [_deal(-100, -50) for _ in range(5)]
    for i, d in enumerate(deals):
        d.id = i + 1
    titles = [d.title for d in deals]

    result = svc.reroll_schedule(deals, datetime.now(UTC), random.Random(3))
    assert [d.title for d in result] == titles


# --- API ------------------------------------------------------------------

async def test_active_only_by_default(client):
    r = await client.get("/api/deals")
    assert r.status_code == 200
    titles = [d["title"] for d in r.json()]
    assert titles == ["Active Deal", "Family Night", "Pizza Pair"]  # featured first


async def test_include_inactive_returns_all(client):
    r = await client.get("/api/deals", params={"include_inactive": True})
    titles = {d["title"] for d in r.json()}
    assert titles == {"Active Deal", "Family Night", "Pizza Pair", "Expired Deal", "Upcoming Deal"}


async def test_active_deal_has_countdown_and_discounted_product(client):
    r = await client.get("/api/deals")
    deal = r.json()[0]
    assert deal["is_active"] is True
    assert deal["seconds_remaining"] > 0
    assert deal["product"]["discounted_price"] == 7.92  # 9.90 - 20%


async def test_conditions_are_exposed_as_structured_fields(client):
    """Conditions travel as numbers, not sentences.

    The client phrases them, because "Orders over $40" is wrong twice over on a
    Hebrew page being browsed in shekels, and the server cannot know either.
    """
    r = await client.get("/api/deals")
    by_title = {d["title"]: d for d in r.json()}

    gated = by_title["Family Night"]
    assert gated["min_subtotal"] == 40.0
    assert gated["min_quantity"] is None

    bundle = by_title["Pizza Pair"]
    assert bundle["min_quantity"] == 2
    assert bundle["min_subtotal"] is None

    # An unconditional offer reports no conditions at all.
    plain = by_title["Active Deal"]
    assert plain["min_subtotal"] is None
    assert plain["min_quantity"] is None
    assert plain["daypart_start_hour"] is None


async def test_refresh_reschedules_every_deal_around_now(client):
    r = await client.post("/api/deals/refresh")
    assert r.status_code == 200

    everything = (await client.get("/api/deals", params={"include_inactive": True})).json()
    now = datetime.now(UTC)

    # Every window has been moved to sit around the present moment...
    for deal in everything:
        assert abs(datetime.fromisoformat(deal["ends_at"]) - now) < timedelta(days=4)
    # ...leaving live offers on the board...
    assert sum(d["is_active"] for d in everything) >= 2
    # ...and the deal whose window had already closed is back on the schedule.
    revived = next(d for d in everything if d["title"] == "Expired Deal")
    assert datetime.fromisoformat(revived["ends_at"]) > now
    # The catalogue itself is untouched, only the schedules moved.
    assert {d["title"] for d in everything} == {
        "Active Deal", "Family Night", "Pizza Pair", "Expired Deal", "Upcoming Deal"
    }


# --- checkout integration -------------------------------------------------

async def test_gated_deal_does_not_apply_below_the_minimum(client):
    headers = await _auth_header(client)
    # 4 x $9.90 = $39.60, just under Family Night's $40, so the weaker
    # product-specific 20% deal is the best one available.
    body = {"items": [{"slug": "margherita", "quantity": 4}], "delivery": DELIVERY}
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]

    assert order["subtotal"] == 39.60
    assert order["discount"] == 7.92  # 20%, not 30%
    assert order["items"][0]["deal_percent"] == 20  # not 30


async def test_gated_deal_applies_once_the_basket_clears_it(client):
    headers = await _auth_header(client)
    # 5 x $9.90 = $49.50 clears $40, so the 30% category deal now wins.
    body = {"items": [{"slug": "margherita", "quantity": 5}], "delivery": DELIVERY}
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]

    assert order["subtotal"] == 49.50
    assert order["discount"] == 14.85  # 30%
    assert "Family Night" in order["items"][0]["deal_label"]


async def test_bundle_needs_the_quantity_before_it_applies(client):
    """One pizza does not unlock a two-pizza bundle, however expensive it is."""
    headers = await _auth_header(client, "bundle-one@example.com")
    body = {"items": [{"slug": "pepperoni", "quantity": 1}], "delivery": DELIVERY}
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]
    # Pepperoni has no product deal in the fixtures, and the pizza-wide offers
    # are gated behind spend or quantity, so nothing applies.
    assert order["discount"] == 0


async def test_bundle_counts_only_the_items_it_applies_to(client):
    """A pizza plus two colas is not "two pizzas"."""
    headers = await _auth_header(client, "bundle-mixed@example.com")
    body = {
        "items": [
            {"slug": "pepperoni", "quantity": 1},
            {"slug": "coca-cola", "quantity": 2},
        ],
        "delivery": DELIVERY,
    }
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]
    assert order["discount"] == 0
