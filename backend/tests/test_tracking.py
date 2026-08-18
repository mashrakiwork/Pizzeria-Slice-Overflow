"""Tests for the delivery tracking engine.

The point of the design is that an order's stage is a pure function of its
drawn durations and the clock, so most of this can be tested without a database
by moving `now` rather than waiting.
"""

import random
from datetime import UTC, datetime, timedelta

from app.models.order import Order, OrderStatus
from app.services import tracking as svc

DELIVERY = {"name": "Test Customer", "phone": "+10000000000", "address": "12 Basil Street"}


def _order(accept=30, prep=240, delivery=900, confirmed_ago=0) -> Order:
    return Order(
        status=OrderStatus.confirmed,
        confirmed_at=datetime.now(UTC) - timedelta(seconds=confirmed_ago),
        accept_seconds=accept,
        prep_seconds=prep,
        delivery_seconds=delivery,
        promised_seconds=svc.PROMISED_SECONDS,
    )


async def _auth_header(client, email="rider@example.com"):
    r = await client.post(
        "/api/auth/register", json={"email": email, "password": "supersecret"}
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def _place_and_confirm(client, headers) -> dict:
    body = {"items": [{"slug": "pepperoni", "quantity": 1}], "delivery": DELIVERY}
    placed = (await client.post("/api/orders", json=body, headers=headers)).json()
    number = placed["order"]["number"]
    return (await client.post(f"/api/orders/{number}/confirm", headers=headers)).json()


# --- drawn timings --------------------------------------------------------


def test_drawn_timings_stay_inside_their_ranges():
    for seed in range(200):
        t = svc.draw_timings(random.Random(seed))
        assert svc.ACCEPT_RANGE[0] <= t["accept_seconds"] <= svc.ACCEPT_RANGE[1]
        assert svc.PREP_RANGE[0] <= t["prep_seconds"] <= svc.PREP_RANGE[1]
        assert svc.DELIVERY_ON_TIME_RANGE[0] <= t["delivery_seconds"] <= svc.DELIVERY_LATE_RANGE[1]


def test_lateness_is_decided_by_the_numbers_not_a_second_coin_flip():
    """Every draw is unambiguously on time or unambiguously late.

    The on-time delivery range must leave room for the worst-case accept + prep
    inside the promise, and the late range must overshoot it even in the best
    case - otherwise `is_late` would disagree with the branch that was taken.
    """
    worst_head = svc.ACCEPT_RANGE[1] + svc.PREP_RANGE[1]
    best_head = svc.ACCEPT_RANGE[0] + svc.PREP_RANGE[0]
    assert worst_head + svc.DELIVERY_ON_TIME_RANGE[1] <= svc.PROMISED_SECONDS
    assert best_head + svc.DELIVERY_LATE_RANGE[0] > svc.PROMISED_SECONDS


def test_most_orders_arrive_on_time():
    rng = random.Random(7)
    late = sum(
        1
        for _ in range(2000)
        if sum(
            (t := svc.draw_timings(rng))[k]
            for k in ("accept_seconds", "prep_seconds", "delivery_seconds")
        )
        > t["promised_seconds"]
    )
    assert 0.1 < late / 2000 < 0.3  # ~20%, so late is the exception


# --- derived stage --------------------------------------------------------


def test_stage_walks_the_journey_as_time_passes():
    order = _order(accept=30, prep=240, delivery=900)
    now = svc._as_utc(order.confirmed_at)
    at = lambda secs: svc.stage_of(order, now + timedelta(seconds=secs))  # noqa: E731

    assert at(0) == OrderStatus.confirmed
    assert at(29) == OrderStatus.confirmed
    assert at(30) == OrderStatus.preparing
    assert at(269) == OrderStatus.preparing
    assert at(270) == OrderStatus.out_for_delivery
    assert at(1169) == OrderStatus.out_for_delivery
    assert at(1170) == OrderStatus.delivered
    assert at(99_999) == OrderStatus.delivered  # and it stays delivered


def test_pending_and_cancelled_orders_have_no_journey():
    for status in (OrderStatus.pending, OrderStatus.cancelled):
        order = _order(confirmed_ago=5000)
        order.status = status
        assert svc.stage_of(order) == status


def test_progress_gives_each_leg_an_equal_third_and_stops_at_the_door():
    order = _order(accept=30, prep=240, delivery=900)
    now = svc._as_utc(order.confirmed_at)
    at = lambda secs: svc.progress(order, now + timedelta(seconds=secs))  # noqa: E731

    assert at(0) == 0
    assert round(at(15), 3) == round(1 / 6, 3)  # halfway through a 30s accept
    assert round(at(30), 3) == round(1 / 3, 3)
    assert round(at(150), 3) == round(1 / 2, 3)  # halfway through prep
    assert round(at(270), 3) == round(2 / 3, 3)
    assert at(1170) == 1.0
    assert at(50_000) == 1.0  # the rider does not overshoot the doorstep


def test_elapsed_keeps_counting_after_delivery():
    order = _order(accept=30, prep=240, delivery=900, confirmed_ago=3600)
    assert svc.elapsed_seconds(order) >= 3600
    assert svc.progress(order) == 1.0


def test_timeline_marks_reached_and_current_stops():
    order = _order(accept=30, prep=240, delivery=900, confirmed_ago=300)
    stops = svc.timeline(order)

    assert [s["key"] for s in stops] == [
        "confirmed",
        "preparing",
        "out_for_delivery",
        "delivered",
    ]
    assert [s["reached"] for s in stops] == [True, True, True, False]
    assert [s["current"] for s in stops] == [False, False, True, False]
    assert stops[2]["at"] == svc._as_utc(order.confirmed_at) + timedelta(seconds=270)


def test_is_late_compares_the_journey_against_the_promise():
    assert svc.is_late(_order(delivery=svc.DELIVERY_ON_TIME_RANGE[1])) is False
    assert svc.is_late(_order(delivery=svc.DELIVERY_LATE_RANGE[0])) is True


# --- rushing --------------------------------------------------------------


def test_rush_to_next_advances_exactly_one_stage():
    order = _order(accept=30, prep=240, delivery=900)
    assert svc.stage_of(order) == OrderStatus.confirmed

    svc.rush_to(order, "next")
    assert svc.stage_of(order) == OrderStatus.preparing
    svc.rush_to(order, "next")
    assert svc.stage_of(order) == OrderStatus.out_for_delivery
    svc.rush_to(order, "next")
    assert svc.stage_of(order) == OrderStatus.delivered
    svc.rush_to(order, "next")  # already there; must not run past the end
    assert svc.stage_of(order) == OrderStatus.delivered


def test_rush_to_delivered_jumps_straight_to_the_door():
    order = _order()
    svc.rush_to(order, "delivered")
    assert svc.stage_of(order) == OrderStatus.delivered
    assert svc.progress(order) == 1.0
    assert order.status == OrderStatus.delivered


def test_rushing_moves_the_eta_with_it():
    """Rushing rewinds the start, so the ETA has to move too - otherwise the
    page would claim a delivered order is still 20 minutes away."""
    order = _order(confirmed_ago=0)
    before = svc.eta_at(order)
    svc.rush_to(order, "delivered")
    assert svc.eta_at(order) < before


# --- API ------------------------------------------------------------------


async def test_confirming_starts_the_clock_and_returns_tracking(client):
    headers = await _auth_header(client)
    order = await _place_and_confirm(client, headers)

    tracking = order["tracking"]
    assert tracking is not None
    assert tracking["stage"] == "confirmed"
    assert tracking["progress"] == 0
    assert len(tracking["stops"]) == 4
    assert tracking["eta_at"] is not None
    assert tracking["seconds_to_eta"] > 0


async def test_unconfirmed_order_has_no_tracking(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "pepperoni", "quantity": 1}], "delivery": DELIVERY}
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]
    assert order["tracking"] is None


async def test_rush_endpoint_delivers_the_order(client):
    headers = await _auth_header(client)
    number = (await _place_and_confirm(client, headers))["number"]

    r = await client.post(
        f"/api/orders/{number}/rush", json={"target": "delivered"}, headers=headers
    )
    assert r.status_code == 200
    assert r.json()["status"] == "delivered"
    assert r.json()["tracking"]["progress"] == 1.0

    # ...and it is still delivered when fetched fresh.
    again = await client.get(f"/api/orders/{number}", headers=headers)
    assert again.json()["status"] == "delivered"


async def test_rush_next_steps_one_stage_at_a_time(client):
    headers = await _auth_header(client)
    number = (await _place_and_confirm(client, headers))["number"]

    stages = []
    for _ in range(3):
        r = await client.post(f"/api/orders/{number}/rush", json={}, headers=headers)
        stages.append(r.json()["status"])
    assert stages == ["preparing", "out_for_delivery", "delivered"]


async def test_rush_rejects_an_unconfirmed_order(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "pepperoni", "quantity": 1}], "delivery": DELIVERY}
    placed = (await client.post("/api/orders", json=body, headers=headers)).json()
    number = placed["order"]["number"]

    r = await client.post(f"/api/orders/{number}/rush", json={}, headers=headers)
    assert r.status_code == 409


async def test_rush_is_scoped_to_the_owner(client):
    alice = await _auth_header(client, "alice@example.com")
    bob = await _auth_header(client, "bob@example.com")
    number = (await _place_and_confirm(client, alice))["number"]

    r = await client.post(f"/api/orders/{number}/rush", json={}, headers=bob)
    assert r.status_code == 404
