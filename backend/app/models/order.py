"""Orders and their line items.

Line items store a *snapshot* (name, unit price, toppings) so an order's history
stays correct even if the menu or prices change later.
"""

import secrets
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import JSON, ForeignKey, Numeric, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin

# Public order number: unambiguous alphabet (no 0/O/1/I) so it reads cleanly and
# can't be casually guessed or enumerated the way a sequential id can.
_ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generate_order_number() -> str:
    """A random, hard-to-guess public identifier for an order (e.g. '7QK4M2PX')."""
    return "".join(secrets.choice(_ORDER_NUMBER_ALPHABET) for _ in range(8))


class OrderStatus(StrEnum):
    pending = "pending"
    confirmed = "confirmed"
    preparing = "preparing"
    out_for_delivery = "out_for_delivery"
    delivered = "delivered"
    cancelled = "cancelled"


class PaymentStatus(StrEnum):
    unpaid = "unpaid"
    paid = "paid"
    failed = "failed"


class Order(Base, TimestampMixin):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Customer-facing order number. Random (not sequential) so it can't be tracked
    # or guessed. The integer id stays internal for relations and routing.
    number: Mapped[str] = mapped_column(
        String(16), unique=True, index=True, default=generate_order_number
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)

    status: Mapped[OrderStatus] = mapped_column(
        SAEnum(OrderStatus, name="order_status"), default=OrderStatus.pending
    )
    payment_status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(PaymentStatus, name="payment_status"), default=PaymentStatus.unpaid
    )
    payment_intent_id: Mapped[str | None] = mapped_column(String(255), default=None)

    # Delivery details
    delivery_name: Mapped[str] = mapped_column(String(120))
    delivery_phone: Mapped[str] = mapped_column(String(32))
    delivery_address: Mapped[str] = mapped_column(String(400))

    # Totals (server-computed). subtotal is the pre-discount sum of line totals;
    # discount is the total saved from applied deals; total = subtotal - discount
    # + delivery_fee.
    subtotal: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    discount: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=Decimal("0.00"))
    delivery_fee: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    total: Mapped[Decimal] = mapped_column(Numeric(8, 2))

    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    product_id: Mapped[int | None] = mapped_column(
        ForeignKey("products.id", ondelete="SET NULL"), default=None
    )

    name: Mapped[str] = mapped_column(String(120))
    unit_price: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    quantity: Mapped[int] = mapped_column()
    line_total: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    # Snapshot of chosen toppings: [{"name": str, "price": float}, ...]
    toppings: Mapped[list[dict]] = mapped_column(JSON, default=list)
    # Whether this line was ordered on a gluten-free crust (adds a surcharge,
    # already baked into unit_price).
    gluten_free: Mapped[bool] = mapped_column(default=False)
    # Deal applied to this line, if any (snapshot for the order history).
    discount: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=Decimal("0.00"))
    deal_label: Mapped[str | None] = mapped_column(String(120), default=None)

    order: Mapped["Order"] = relationship(back_populates="items")
