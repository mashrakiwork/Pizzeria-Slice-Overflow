"""Foreign exchange rates, so the storefront can quote and charge in ILS.

Every price in the database is stored in one base currency (USD). That is
deliberate: a menu whose prices drift with the exchange rate is a menu nobody
can reason about, and a discount expressed in one currency has to be applied in
that currency to come out right. Conversion happens at the edge, once, on the
way to the customer.

Rates come from Frankfurter, which publishes the European Central Bank's daily
reference rates: no API key, no account, no request quota, CORS enabled, and
open source. That combination is rare among FX APIs and it is the reason this
service can ship in a public demo at all.

Three properties matter more than freshness here:

* **A price always renders.** The ECB publishes once per working day, so a
  six-hour cache is already fresher than the data. If the fetch fails the cache
  is served stale, and if there is no cache at all a static table is used. A
  storefront that shows no price because a third party is down is worse than
  one showing yesterday's rate.
* **The rate is pinned at checkout.** An order records the rate it was charged
  at (see models/order.py). Recomputing an old order's total from today's rate
  would quietly rewrite history.
* **One fetch, not one per request.** A lock around the refresh means a burst
  of traffic on a cold cache makes a single outbound call.
"""

import asyncio
import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

import httpx

logger = logging.getLogger(__name__)

#: Prices are stored in this currency. Everything else is derived from it.
BASE = "USD"

#: What the storefront offers. Keeping this explicit (rather than passing the
#: provider's whole list through) means the currency picker only ever shows
#: currencies the fallback table also covers, so the two can't disagree.
SUPPORTED: tuple[str, ...] = (BASE, "ILS", "EUR", "GBP")

#: The ECB refreshes once per working day, so anything under a day is already
#: fresher than the upstream data. Six hours keeps a long-running demo from
#: pinning a rate for a week without making the API chatty.
TTL = timedelta(hours=6)

#: Deliberately short. This sits in front of a page render, and a slow rate
#: provider must degrade to the cached value rather than hold up the menu.
TIMEOUT = httpx.Timeout(3.0)

# The versioned .dev host. The older api.frankfurter.app 301-redirects here,
# and httpx does not follow redirects by default, so pointing at the old one
# silently degraded every lookup to the fallback table.
_ENDPOINT = "https://api.frankfurter.dev/v1/latest"

#: Last-resort rates for when the provider has never been reachable: a fresh
#: container with no cache and no outbound network. Approximate mid-market
#: values, good enough to render a plausible price and never used to charge
#: anyone without being labelled stale in the response.
FALLBACK_RATES: dict[str, Decimal] = {
    "USD": Decimal("1"),
    "ILS": Decimal("2.95"),
    "EUR": Decimal("0.86"),
    "GBP": Decimal("0.74"),
}

_CENTS = Decimal("0.01")


@dataclass(frozen=True)
class Rates:
    """A snapshot of what one unit of the base currency buys."""

    base: str
    rates: dict[str, Decimal]
    fetched_at: datetime
    #: False when these came from FALLBACK_RATES rather than the provider. The
    #: API passes this through so the UI can say prices are indicative.
    live: bool

    def rate_for(self, currency: str) -> Decimal:
        """The rate for a currency, falling back to the base (1) if unknown."""
        return self.rates.get(currency.upper(), Decimal("1"))

    @property
    def age(self) -> timedelta:
        return datetime.now(UTC) - self.fetched_at


_cache: Rates | None = None
_lock = asyncio.Lock()


def _fallback() -> Rates:
    return Rates(
        base=BASE,
        rates=dict(FALLBACK_RATES),
        # Epoch, not "now": a fallback must never look fresh, and dating it in
        # the past means the next call still tries the provider.
        fetched_at=datetime.fromtimestamp(0, UTC),
        live=False,
    )


async def _fetch() -> Rates:
    """Pull the latest reference rates. Raises on any transport or shape error."""
    symbols = ",".join(c for c in SUPPORTED if c != BASE)
    async with httpx.AsyncClient(timeout=TIMEOUT) as client:
        response = await client.get(_ENDPOINT, params={"base": BASE, "symbols": symbols})
        response.raise_for_status()
        payload = response.json()

    # Decimal(str(...)) rather than Decimal(float): going through the float
    # would bake in a binary rounding error before any money is multiplied.
    rates = {BASE: Decimal("1")}
    for currency, value in payload["rates"].items():
        if currency in SUPPORTED:
            rates[currency] = Decimal(str(value))

    missing = [c for c in SUPPORTED if c not in rates]
    if missing:
        raise ValueError(f"provider did not return {', '.join(missing)}")

    return Rates(base=BASE, rates=rates, fetched_at=datetime.now(UTC), live=True)


async def get_rates(*, force: bool = False) -> Rates:
    """Current rates, refreshing at most once per TTL.

    Never raises. A provider outage serves the last good snapshot, or the
    static table if there has never been one.
    """
    global _cache

    if not force and _cache is not None and _cache.age < TTL:
        return _cache

    async with _lock:
        # Re-check inside the lock: while this call waited, another may have
        # already refreshed, and there is no reason to fetch twice.
        if not force and _cache is not None and _cache.age < TTL:
            return _cache
        try:
            _cache = await _fetch()
        except Exception as exc:  # noqa: BLE001 - any failure degrades the same way
            if _cache is None:
                logger.warning("FX provider unreachable, using static rates: %s", exc)
                _cache = _fallback()
            else:
                # Keep serving the stale snapshot. Bumping fetched_at would
                # hide the outage; leaving it means we retry on the next call.
                logger.warning(
                    "FX refresh failed, serving rates from %s: %s", _cache.fetched_at, exc
                )
        return _cache


def convert(amount: Decimal, rate: Decimal) -> Decimal:
    """Convert a base-currency amount at a given rate, rounded to the cent.

    Half-up, because that is what a customer expects to see on a receipt.
    """
    return (amount * rate).quantize(_CENTS, rounding=ROUND_HALF_UP)


def normalize(currency: str | None) -> str:
    """Coerce arbitrary input to a supported currency code, defaulting to base."""
    if not currency:
        return BASE
    code = currency.strip().upper()
    return code if code in SUPPORTED else BASE


def reset_cache() -> None:
    """Drop the cached snapshot. For tests, which must not depend on the network."""
    global _cache
    _cache = None
