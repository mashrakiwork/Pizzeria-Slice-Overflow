"""Business logic for deals: validity window and discounted pricing.

Kept separate from the route handlers so it can be unit-tested in isolation and
reused (e.g. when applying a deal's discount inside the cart).
"""

from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from app.models.deal import Deal


def _as_utc(dt: datetime) -> datetime:
    """Normalize a datetime to timezone-aware UTC.

    SQLite returns naive datetimes even for timezone columns; PostgreSQL returns
    aware ones. Treating naive values as UTC keeps comparisons correct on both.
    """
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


def is_active(deal: Deal, now: datetime | None = None) -> bool:
    now = now or datetime.now(UTC)
    return _as_utc(deal.starts_at) <= now <= _as_utc(deal.ends_at)


def seconds_remaining(deal: Deal, now: datetime | None = None) -> int | None:
    """Whole seconds until the deal ends, or None if it is not currently active."""
    now = now or datetime.now(UTC)
    if not is_active(deal, now):
        return None
    return int((_as_utc(deal.ends_at) - now).total_seconds())


def discounted_price(base_price: Decimal, discount_percent: int) -> Decimal:
    factor = Decimal(100 - discount_percent) / Decimal(100)
    return (base_price * factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
