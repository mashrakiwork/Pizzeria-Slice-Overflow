"""Checkout and order endpoints. All require an authenticated user (or guest).

Orders are addressed by their public `number`, never by the integer primary key,
so nothing enumerable ever appears in a URL.
"""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_language
from app.core.config import settings
from app.core.database import get_db
from app.models.order import Order, OrderStatus, PaymentStatus
from app.models.user import User
from app.schemas.order import CheckoutIn, CheckoutOut, OrderOut, RushIn, TrackingOut
from app.services import payments, tracking
from app.services.orders import CheckoutError, build_order

router = APIRouter(prefix="/orders", tags=["orders"])


def _serialize(order: Order, now: datetime | None = None) -> OrderOut:
    """Attach live tracking and report the *derived* stage as the status."""
    now = now or datetime.now(UTC)
    out = OrderOut.model_validate(order)

    if order.confirmed_at is None:
        return out

    eta = tracking.eta_at(order)
    out.status = tracking.stage_of(order, now)
    out.tracking = TrackingOut(
        stage=out.status,
        stops=tracking.timeline(order, now),
        progress=tracking.progress(order, now),
        elapsed_seconds=tracking.elapsed_seconds(order, now),
        eta_at=eta,
        promised_at=tracking.promised_at(order),
        seconds_to_eta=max(0, int((eta - now).total_seconds())) if eta else 0,
        is_late=tracking.is_late(order),
        late_by_seconds=max(0, tracking.total_seconds(order) - order.promised_seconds),
    )
    return out


async def _get_owned_order(db: AsyncSession, number: str, user_id: int) -> Order:
    result = await db.execute(select(Order).where(Order.number == number))
    order = result.scalar_one_or_none()
    if order is None or order.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order


@router.post("", response_model=CheckoutOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: CheckoutIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    try:
        order = await build_order(db, user.id, body, lang)
    except CheckoutError as exc:
        raise HTTPException(422, str(exc)) from exc

    db.add(order)
    await db.flush()  # assign order.id before creating the payment intent

    intent = await payments.create_payment_intent(
        order.total_charged, order.id, order.currency
    )
    order.payment_intent_id = intent["id"]
    await db.commit()
    await db.refresh(order)

    return CheckoutOut(
        order=_serialize(order),
        client_secret=intent["client_secret"],
        publishable_key=settings.stripe_publishable_key,
        mock=intent["mock"],
    )


@router.post("/{number}/confirm", response_model=OrderOut)
async def confirm_order(
    number: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await _get_owned_order(db, number, user.id)
    if order.payment_status == PaymentStatus.paid:
        return _serialize(order)

    if not await payments.is_payment_succeeded(order.payment_intent_id):
        order.payment_status = PaymentStatus.failed
        await db.commit()
        raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "Payment not completed")

    # Payment settling is what starts the kitchen clock, and it is the only
    # moment the fulfilment timings are drawn.
    order.payment_status = PaymentStatus.paid
    order.status = OrderStatus.confirmed
    order.confirmed_at = datetime.now(UTC)
    for field, value in tracking.draw_timings().items():
        setattr(order, field, value)

    await db.commit()
    await db.refresh(order)
    return _serialize(order)


@router.post("/{number}/rush", response_model=OrderOut)
async def rush_order(
    number: str,
    body: RushIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Skip the wait on a demo order - nobody watches a 30-minute timer.

    This rewinds the order's start so it has genuinely been travelling long
    enough to reach the requested stage, leaving every derived value consistent.
    """
    if not settings.demo_actions_enabled:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Demo actions are disabled on this deployment"
        )

    order = await _get_owned_order(db, number, user.id)
    if order.confirmed_at is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Order has not been confirmed yet")

    tracking.rush_to(order, body.target)
    await db.commit()
    await db.refresh(order)
    return _serialize(order)


@router.get("", response_model=list[OrderOut])
async def list_orders(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await db.execute(
        select(Order).where(Order.user_id == user.id).order_by(Order.id.desc())
    )
    now = datetime.now(UTC)
    return [_serialize(order, now) for order in rows.scalars().all()]


@router.get("/{number}", response_model=OrderOut)
async def get_order(
    number: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return _serialize(await _get_owned_order(db, number, user.id))
