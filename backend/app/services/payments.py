"""Payment provider abstraction.

Uses real Stripe when STRIPE_SECRET_KEY is configured (test keys recommended),
otherwise a mock provider so the full checkout flow runs with zero setup in dev.
Stripe's SDK is synchronous, so calls are offloaded to a worker thread.
"""

from decimal import Decimal

import stripe
from starlette.concurrency import run_in_threadpool

from app.core.config import settings


def _enabled() -> bool:
    return bool(settings.stripe_secret_key)


def _to_minor_units(amount: Decimal) -> int:
    """Convert a currency amount to the smallest unit (e.g. dollars -> cents)."""
    return int((amount * 100).to_integral_value())


async def create_payment_intent(
    amount: Decimal, order_id: int, currency: str | None = None
) -> dict:
    """Create a payment intent, returning its id, client secret and mock flag.

    The amount and currency are the ones recorded on the order, not a fixed
    setting: a customer who chose to pay in shekels is charged in shekels.
    """
    if not _enabled():
        return {
            "id": f"mock_pi_{order_id}",
            "client_secret": f"mock_secret_{order_id}",
            "mock": True,
        }

    stripe.api_key = settings.stripe_secret_key
    intent = await run_in_threadpool(
        stripe.PaymentIntent.create,
        amount=_to_minor_units(amount),
        currency=(currency or settings.currency).lower(),
        metadata={"order_id": order_id},
        automatic_payment_methods={"enabled": True},
    )
    return {"id": intent.id, "client_secret": intent.client_secret, "mock": False}


async def is_payment_succeeded(intent_id: str | None) -> bool:
    """Whether the given payment intent has completed successfully."""
    if not intent_id:
        return False
    if intent_id.startswith("mock_"):
        return True  # the mock provider settles immediately on confirm
    stripe.api_key = settings.stripe_secret_key
    intent = await run_in_threadpool(stripe.PaymentIntent.retrieve, intent_id)
    return intent.status == "succeeded"
