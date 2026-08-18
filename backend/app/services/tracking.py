"""Live order tracking.

The kitchen and the rider are simulated, but the simulation is *honest*: each
order draws its three durations once, when payment settles, and from then on
every answer about it - which stage it is in, where the rider is, whether it
will be late - is a pure function of those numbers and the current time. No
background worker mutates rows, and two clients polling a second apart see a
consistent story. This mirrors how the deals engine derives `is_active`.

Timings, drawn per order:

    accept    15-45s    the kitchen picks the ticket up
    prep      3-5 min   stretched, topped, wood-fired
    delivery  10-24 min normally, 27-35 min on an unlucky run

The delivery promise is 30 minutes. The unlucky branch is drawn about one order
in five and is chosen so that accept + prep + delivery always overshoots the
promise, while the normal branch always beats it - so `is_late` is a fact about
the numbers rather than a second, independent coin flip.
"""

import random
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from app.models.order import Order, OrderStatus

PROMISED_SECONDS = 30 * 60

ACCEPT_RANGE = (15, 45)
PREP_RANGE = (3 * 60, 5 * 60)
# Upper bound leaves room for the worst-case accept + prep (345s) to still land
# inside the 30-minute promise. The late branch starts past where the best-case
# accept + prep (195s) would.
DELIVERY_ON_TIME_RANGE = (10 * 60, 24 * 60)
DELIVERY_LATE_RANGE = (27 * 60, 35 * 60)
LATE_CHANCE = 0.2


@dataclass(frozen=True)
class Stage:
    """One stop on the tracker."""

    key: str
    label: str
    detail: str
    #: Seconds after confirmation at which this stage is reached.
    at_seconds: int


# The four stops, in order. `at_seconds` is filled in per order by `timeline`.
STAGE_LABELS: tuple[tuple[str, str, str], ...] = (
    ("confirmed", "Order confirmed", "Payment taken and sent to the kitchen."),
    ("preparing", "In the oven", "Hand-stretched, topped, and into the wood fire."),
    ("out_for_delivery", "On the way", "Boxed up and with your rider."),
    ("delivered", "Delivered", "Enjoy it while it's hot."),
)


def draw_timings(rng: random.Random | None = None) -> dict[str, int]:
    """Roll the durations for a new order. Called once, at confirmation."""
    rng = rng or random.Random()
    delivery_range = (
        DELIVERY_LATE_RANGE if rng.random() < LATE_CHANCE else DELIVERY_ON_TIME_RANGE
    )
    return {
        "accept_seconds": rng.randint(*ACCEPT_RANGE),
        "prep_seconds": rng.randint(*PREP_RANGE),
        "delivery_seconds": rng.randint(*delivery_range),
        "promised_seconds": PROMISED_SECONDS,
    }


def _as_utc(dt: datetime) -> datetime:
    """SQLite hands back naive datetimes; treat those as UTC."""
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


def total_seconds(order: Order) -> int:
    """How long the whole journey takes, start to doorstep."""
    return order.accept_seconds + order.prep_seconds + order.delivery_seconds


def stage_offsets(order: Order) -> list[int]:
    """Seconds after confirmation at which each stage begins."""
    return [
        0,
        order.accept_seconds,
        order.accept_seconds + order.prep_seconds,
        total_seconds(order),
    ]


def elapsed_seconds(order: Order, now: datetime | None = None) -> int:
    """Seconds since the order was confirmed (0 while it is still unpaid)."""
    if order.confirmed_at is None:
        return 0
    now = now or datetime.now(UTC)
    return max(0, int((now - _as_utc(order.confirmed_at)).total_seconds()))


def stage_of(order: Order, now: datetime | None = None) -> OrderStatus:
    """Where the order actually is right now.

    Orders that were never paid for, or were cancelled, keep their stored
    status - there is no journey to derive.
    """
    if order.status in (OrderStatus.pending, OrderStatus.cancelled):
        return order.status
    if order.confirmed_at is None:
        return OrderStatus.confirmed

    elapsed = elapsed_seconds(order, now)
    offsets = stage_offsets(order)
    if elapsed >= offsets[3]:
        return OrderStatus.delivered
    if elapsed >= offsets[2]:
        return OrderStatus.out_for_delivery
    if elapsed >= offsets[1]:
        return OrderStatus.preparing
    return OrderStatus.confirmed


def progress(order: Order, now: datetime | None = None) -> float:
    """The rider's position along the tracker, 0..1.

    Each of the three legs owns an equal third of the track regardless of how
    long it actually takes, so a 20-second handover and a 20-minute ride both
    read clearly. Clamped at 1: the rider stops at the door even though the
    elapsed clock keeps running.
    """
    if order.confirmed_at is None or total_seconds(order) == 0:
        return 0.0

    elapsed = elapsed_seconds(order, now)
    offsets = stage_offsets(order)
    for leg in range(3):
        start, end = offsets[leg], offsets[leg + 1]
        if elapsed < end:
            span = max(1, end - start)
            return (leg + (elapsed - start) / span) / 3
    return 1.0


def eta_at(order: Order) -> datetime | None:
    """When the order is expected at the door."""
    if order.confirmed_at is None:
        return None
    return _as_utc(order.confirmed_at) + timedelta(seconds=total_seconds(order))


def promised_at(order: Order) -> datetime | None:
    """The deadline quoted at checkout."""
    if order.confirmed_at is None:
        return None
    return _as_utc(order.confirmed_at) + timedelta(seconds=order.promised_seconds)


def is_late(order: Order) -> bool:
    """Whether this order overshoots the promise made at checkout."""
    if order.confirmed_at is None:
        return False
    return total_seconds(order) > order.promised_seconds


def timeline(order: Order, now: datetime | None = None) -> list[dict]:
    """The four stops, each with its timestamp and whether it has happened."""
    now = now or datetime.now(UTC)
    elapsed = elapsed_seconds(order, now)
    offsets = stage_offsets(order)
    current = stage_of(order, now)

    stops: list[dict] = []
    for (key, label, detail), offset in zip(STAGE_LABELS, offsets, strict=True):
        at = (
            _as_utc(order.confirmed_at) + timedelta(seconds=offset)
            if order.confirmed_at is not None
            else None
        )
        stops.append(
            {
                "key": key,
                "label": label,
                "detail": detail,
                "at": at,
                "reached": order.confirmed_at is not None and elapsed >= offset,
                "current": key == current,
            }
        )
    return stops


def rush_to(order: Order, target: str, now: datetime | None = None) -> None:
    """Fast-forward the order (a demo affordance - nobody waits 30 minutes).

    Rather than writing a new status, this rewinds `confirmed_at` so the order
    has genuinely *been* travelling for long enough to reach `target`. Every
    derived value stays consistent, and the ETA moves with it.

    `target` is either "next" (the following stage) or "delivered".
    """
    if order.confirmed_at is None:
        return

    offsets = stage_offsets(order)
    if target == "delivered":
        wanted = offsets[3]
    else:
        elapsed = elapsed_seconds(order, now)
        wanted = next((o for o in offsets if o > elapsed), offsets[3])

    # Overshoot the boundary by a second. Landing exactly on it leaves the
    # target stage only just reached, and any client whose clock is a moment
    # behind ours renders the *previous* stage instead, a "Deliver now" button
    # that reports two seconds remaining.
    now = now or datetime.now(UTC)
    order.confirmed_at = now - timedelta(seconds=wanted + 1)
    order.status = stage_of(order, now)
