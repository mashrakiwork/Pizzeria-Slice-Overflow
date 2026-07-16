"""Checkout and order endpoints. All require an authenticated user (or guest)."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.order import Order, OrderStatus, PaymentStatus
from app.models.user import User
from app.schemas.order import CheckoutIn, CheckoutOut, OrderOut
from app.services import payments
from app.services.orders import CheckoutError, build_order

router = APIRouter(prefix="/orders", tags=["orders"])


async def _get_owned_order(db: AsyncSession, order_id: int, user_id: int) -> Order:
    order = await db.get(Order, order_id)
    if order is None or order.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order


@router.post("", response_model=CheckoutOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: CheckoutIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        order = await build_order(db, user.id, body)
    except CheckoutError as exc:
        raise HTTPException(422, str(exc)) from exc

    db.add(order)
    await db.flush()  # assign order.id before creating the payment intent

    intent = await payments.create_payment_intent(order.total, order.id)
    order.payment_intent_id = intent["id"]
    await db.commit()
    await db.refresh(order)

    return CheckoutOut(
        order=OrderOut.model_validate(order),
        client_secret=intent["client_secret"],
        publishable_key=settings.stripe_publishable_key,
        mock=intent["mock"],
    )


@router.post("/{order_id}/confirm", response_model=OrderOut)
async def confirm_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await _get_owned_order(db, order_id, user.id)
    if order.payment_status == PaymentStatus.paid:
        return order

    if await payments.is_payment_succeeded(order.payment_intent_id):
        order.payment_status = PaymentStatus.paid
        order.status = OrderStatus.confirmed
        await db.commit()
        await db.refresh(order)
        return order

    order.payment_status = PaymentStatus.failed
    await db.commit()
    raise HTTPException(status.HTTP_402_PAYMENT_REQUIRED, "Payment not completed")


@router.get("", response_model=list[OrderOut])
async def list_orders(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await db.execute(
        select(Order).where(Order.user_id == user.id).order_by(Order.id.desc())
    )
    return list(rows.scalars().all())


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _get_owned_order(db, order_id, user.id)
