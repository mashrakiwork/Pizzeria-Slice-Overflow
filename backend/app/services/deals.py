"""Business logic for deals: validity windows, unlock conditions, pricing.

Kept separate from the route handlers so it can be unit-tested in isolation and
reused (e.g. when applying a deal's discount inside the cart).

A deal is *live* when three things hold at once:
  1. now falls inside its [starts_at, ends_at] campaign window;
  2. now falls inside its daypart, if it has one (a lunch rush, a late-night
     special), evaluated in UTC and rendered by clients in local time,
  3. the basket clears its `min_subtotal`, if it has one.

(1) and (2) are properties of the clock and decide whether a deal is *shown*.
(3) is a property of the cart and decides whether it actually *applies*, which
is why `best_deal_for` takes the subtotal.
"""

import random
from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from app.models.deal import Deal
from app.models.product import Product


def _as_utc(dt: datetime) -> datetime:
    """Normalize a datetime to timezone-aware UTC.

    SQLite returns naive datetimes even for timezone columns. PostgreSQL returns
    aware ones. Treating naive values as UTC keeps comparisons correct on both.
    """
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


# --- Daypart windows ------------------------------------------------------


def has_daypart(deal: Deal) -> bool:
    return deal.daypart_start_hour is not None and deal.daypart_end_hour is not None


def in_daypart(deal: Deal, now: datetime | None = None) -> bool:
    """Whether `now` falls inside the deal's hours-of-day window.

    The end hour is exclusive and the window may wrap past midnight, so a
    21:00-02:00 late-night special covers 23:00 and 01:00 but not 03:00.
    """
    if not has_daypart(deal):
        return True
    now = now or datetime.now(UTC)
    hour = _as_utc(now).hour
    start, end = deal.daypart_start_hour, deal.daypart_end_hour
    if start == end:
        return True  # a full-day window
    if start < end:
        return start <= hour < end
    return hour >= start or hour < end  # wraps past midnight


def _daypart_ends_at(deal: Deal, now: datetime) -> datetime:
    """The next moment the deal's daypart closes, at or after `now`."""
    now = _as_utc(now)
    end_hour = deal.daypart_end_hour
    assert end_hour is not None
    close = now.replace(hour=end_hour % 24, minute=0, second=0, microsecond=0)
    if close <= now:
        close += timedelta(days=1)
    return close


# --- Availability ---------------------------------------------------------


def is_active(deal: Deal, now: datetime | None = None) -> bool:
    """Whether the deal is live right now (campaign window *and* daypart)."""
    now = now or datetime.now(UTC)
    in_window = _as_utc(deal.starts_at) <= now <= _as_utc(deal.ends_at)
    return in_window and in_daypart(deal, now)


def seconds_remaining(deal: Deal, now: datetime | None = None) -> int | None:
    """Whole seconds until the offer stops applying, or None if not active.

    For a deal with a daypart this is whichever comes first: the end of today's
    window or the end of the campaign - so the countdown never promises more
    time than the customer actually has.
    """
    now = now or datetime.now(UTC)
    if not is_active(deal, now):
        return None
    ends = _as_utc(deal.ends_at)
    if has_daypart(deal):
        ends = min(ends, _daypart_ends_at(deal, now))
    return int((ends - now).total_seconds())


def matches_product(deal: Deal, product: Product) -> bool:
    """Whether the offer applies to this product at all."""
    return deal.product_id == product.id or deal.category_id == product.category_id


def unlocked_by(deal: Deal, subtotal: Decimal, quantity: int = 0) -> bool:
    """Whether a basket clears every condition on the offer.

    `subtotal` is the whole basket. `quantity` is how many *matching* items it
    holds, which is not the same thing: "any two pizzas" has to count pizzas,
    not drinks, so the caller works it out per deal.
    """
    if deal.min_subtotal is not None and subtotal < deal.min_subtotal:
        return False
    if deal.min_quantity is not None and quantity < deal.min_quantity:
        return False
    return True


# --- Pricing --------------------------------------------------------------


def discounted_price(base_price: Decimal, discount_percent: int) -> Decimal:
    factor = Decimal(100 - discount_percent) / Decimal(100)
    return (base_price * factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def best_deal_for(
    product: Product, deals: list[Deal], line_total: Decimal | None = None
) -> Deal | None:
    """The single best offer for one line, or None.

    **Exactly one deal applies per line.** This is the rule that keeps the
    engine honest, and it is what stops overlapping tiers from being farmed: a
    basket of three pizzas satisfies both "any two pizzas, 10% off" and "three
    or more, 15% off", and the line takes 15% rather than 25%. The tiers are
    rungs on one ladder, not a set of coupons to collect.

    `deals` must already be filtered to what the whole basket unlocked, because
    a condition like "any two pizzas" cannot be judged from a single product.

    Ranking is by **money saved on this line**, not by headline percentage.
    With only percentage offers the two orders agree, but they stop agreeing
    the moment a fixed-amount discount exists, and "the better deal" has always
    meant the one that saves more. Ties fall back to the larger percentage and
    then to the lower id, so the same basket always prices the same way instead
    of depending on the order rows came back from the database.
    """
    applicable = [d for d in deals if matches_product(d, product)]
    if not applicable:
        return None
    # `d.id or 0`: an offer built in memory and not yet flushed has no id,
    # and tie-breaking must not be the thing that crashes pricing.
    if line_total is None:
        return max(applicable, key=lambda d: (d.discount_percent, -(d.id or 0)))
    return max(
        applicable,
        key=lambda d: (
            line_discount(line_total, d.discount_percent),
            d.discount_percent,
            -(d.id or 0),
        ),
    )


def line_discount(line_total: Decimal, discount_percent: int) -> Decimal:
    """Money saved on a line total for a given percentage, rounded to cents."""
    raw = line_total * Decimal(discount_percent) / Decimal(100)
    return raw.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


# --- Demo scheduling ------------------------------------------------------
#
# Offers expiring on their own is the point of the engine, but it leaves a demo
# that has been running for a week with an empty deals page. Rerolling assigns
# every deal a fresh campaign window relative to `now` - it never creates or
# deletes rows, so the catalogue of offers stays exactly as seeded.

# Campaign lengths, in hours, cycled across the deals so the countdowns on the
# page are visibly different from each other rather than all reading "2d 23h".
_CAMPAIGN_HOURS = (3, 8, 26, 50, 71, 12)


def reroll_schedule(
    deals: list[Deal], now: datetime | None = None, rng: random.Random | None = None
) -> list[Deal]:
    """Give every deal a fresh window so the demo has live offers again.

    Two deals are deliberately left off the board - one upcoming, one just
    expired - so the page keeps demonstrating that offers come and go. Any deal
    with a daypart gets one centred on the current hour, so it is live now.
    """
    now = _as_utc(now or datetime.now(UTC))
    rng = rng or random.Random()

    ordered = sorted(deals, key=lambda d: d.id or 0)
    for index, deal in enumerate(ordered):
        if len(ordered) > 2 and index == len(ordered) - 1:
            # Freshly expired: proof that deals really do drop off.
            deal.starts_at = now - timedelta(days=2)
            deal.ends_at = now - timedelta(minutes=rng.randint(5, 90))
        elif len(ordered) > 3 and index == len(ordered) - 2:
            # Upcoming: hidden until it starts.
            deal.starts_at = now + timedelta(hours=rng.randint(2, 20))
            deal.ends_at = deal.starts_at + timedelta(days=2)
        else:
            hours = _CAMPAIGN_HOURS[index % len(_CAMPAIGN_HOURS)]
            deal.starts_at = now - timedelta(hours=rng.randint(1, 6))
            deal.ends_at = now + timedelta(hours=hours, minutes=rng.randint(0, 59))

        if has_daypart(deal):
            # Anchor the daypart on the current hour so it is open right now,
            # keeping the same window length it was authored with.
            span = (deal.daypart_end_hour - deal.daypart_start_hour) % 24 or 4
            deal.daypart_start_hour = (now.hour - 1) % 24
            deal.daypart_end_hour = (deal.daypart_start_hour + span) % 24

    return ordered
