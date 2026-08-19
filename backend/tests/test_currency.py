"""Currency conversion, rate caching, and paying in a non-base currency.

Nothing here touches the network: the autouse `static_rates` fixture in
conftest pins the table, and the cache tests drive `_fetch` with fakes. A test
that depends on today's real exchange rate is a test that fails on a Tuesday.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.services import fx
from tests.conftest import TEST_RATES
from tests.test_orders import DELIVERY, _auth_header

# --- pure conversion -------------------------------------------------------


def test_convert_rounds_to_the_cent_half_up():
    # 10.005 lands exactly on the half; a receipt rounds it up.
    assert fx.convert(Decimal("10.00"), Decimal("1.0005")) == Decimal("10.01")
    assert fx.convert(Decimal("11.00"), Decimal("3.68")) == Decimal("40.48")


def test_convert_at_par_is_identity():
    assert fx.convert(Decimal("18.34"), Decimal("1")) == Decimal("18.34")


def test_normalize_accepts_supported_codes_and_rejects_the_rest():
    assert fx.normalize("ils") == "ILS"
    assert fx.normalize(" eur ") == "EUR"
    # Unsupported, empty and missing all fall back rather than erroring: a bad
    # currency on a checkout should still produce an order.
    assert fx.normalize("XYZ") == fx.BASE
    assert fx.normalize("") == fx.BASE
    assert fx.normalize(None) == fx.BASE


def test_rate_for_unknown_currency_is_par():
    rates = fx.Rates(
        base="USD", rates={"USD": Decimal("1")}, fetched_at=datetime.now(UTC), live=True
    )
    assert rates.rate_for("JPY") == Decimal("1")


# --- caching and degradation ----------------------------------------------


async def test_rates_are_cached_within_the_ttl(monkeypatch):
    calls = 0

    async def counting_fetch():
        nonlocal calls
        calls += 1
        return fx.Rates(
            base="USD",
            rates={"USD": Decimal("1"), "ILS": Decimal("3.5")},
            fetched_at=datetime.now(UTC),
            live=True,
        )

    fx.reset_cache()
    monkeypatch.setattr(fx, "_fetch", counting_fetch)

    first = await fx.get_rates()
    second = await fx.get_rates()

    assert calls == 1
    assert first.rate_for("ILS") == second.rate_for("ILS") == Decimal("3.5")


async def test_a_failed_refresh_keeps_serving_the_last_good_rates(monkeypatch):
    """An outage must degrade to a stale price, never to no price."""
    good = fx.Rates(
        base="USD",
        rates={"USD": Decimal("1"), "ILS": Decimal("3.5")},
        # Older than the TTL, so the next call is forced to attempt a refresh.
        fetched_at=datetime.now(UTC) - fx.TTL - timedelta(minutes=1),
        live=True,
    )
    fx.reset_cache()
    monkeypatch.setattr(fx, "_cache", good)

    async def failing_fetch():
        raise RuntimeError("provider down")

    monkeypatch.setattr(fx, "_fetch", failing_fetch)

    served = await fx.get_rates()
    assert served.rate_for("ILS") == Decimal("3.5")
    # fetched_at is untouched, so the outage stays visible and the next call
    # tries again rather than sitting on the stale value for a full TTL.
    assert served.fetched_at == good.fetched_at


async def test_a_cold_cache_and_a_dead_provider_falls_back_to_the_static_table(monkeypatch):
    async def failing_fetch():
        raise RuntimeError("provider down")

    fx.reset_cache()
    monkeypatch.setattr(fx, "_fetch", failing_fetch)

    served = await fx.get_rates()
    assert served.live is False
    assert served.rate_for("ILS") == fx.FALLBACK_RATES["ILS"]


async def test_every_supported_currency_has_a_fallback_rate():
    """The picker is built from SUPPORTED, so a gap here is an unpriceable option."""
    assert set(fx.SUPPORTED) <= set(fx.FALLBACK_RATES)


# --- the endpoint ----------------------------------------------------------


async def test_rates_endpoint_reports_the_base_and_supported_set(client):
    r = await client.get("/api/currency/rates")
    assert r.status_code == 200
    body = r.json()

    assert body["base"] == "USD"
    assert body["rates"]["USD"] == 1
    assert set(body["supported"]) == set(fx.SUPPORTED)
    assert body["updated_at"].endswith("Z") or "+" in body["updated_at"]


# --- checkout --------------------------------------------------------------


async def test_checkout_records_the_currency_and_the_rate_it_charged(client):
    headers = await _auth_header(client)
    body = {
        "items": [{"slug": "margherita", "quantity": 2}],
        "delivery": DELIVERY,
        "currency": "ILS",
    }
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]

    # Totals stay in the base currency so reporting never has to convert back.
    assert order["total"] == 18.34
    assert order["currency"] == "ILS"
    assert order["fx_rate"] == float(TEST_RATES["ILS"])
    # 18.34 x 3.50 = 64.19, to the cent.
    assert order["total_charged"] == 64.19


async def test_checkout_defaults_to_the_base_currency(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "margherita", "quantity": 2}], "delivery": DELIVERY}
    order = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]

    assert order["currency"] == "USD"
    assert order["fx_rate"] == 1
    assert order["total_charged"] == order["total"]


async def test_an_unsupported_currency_is_charged_at_par_rather_than_rejected(client):
    headers = await _auth_header(client)
    body = {
        "items": [{"slug": "margherita", "quantity": 2}],
        "delivery": DELIVERY,
        "currency": "XYZ",
    }
    response = await client.post("/api/orders", json=body, headers=headers)

    assert response.status_code == 201
    order = response.json()["order"]
    assert order["currency"] == "USD"
    assert order["total_charged"] == order["total"]
