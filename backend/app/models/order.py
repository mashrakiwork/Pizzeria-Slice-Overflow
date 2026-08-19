"""Orders and their line items.

Line items store a *snapshot* (name, unit price, toppings) so an order's history
stays correct even if the menu or prices change later.

Fulfilment works the same way the deals engine does: instead of a background job
walking orders through the kitchen, each order draws its own durations once (at
confirmation) and its current stage is derived from the clock at read time. See
app/services/tracking.py.
"""

import secrets
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import JSON, DateTime, ForeignKey, Numeric, String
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

    # The last *decided* state. Fulfilment progress (preparing -> out for
    # delivery -> delivered) is derived from the timings below rather than read
    # from here. Tracking.stage_of is the single answer to "where is it now".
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

    # --- Fulfilment timings ------------------------------------------------
    # The clock starts when payment settles. The three durations are drawn once,
    # then never change, so every client computing the current stage from them
    # agrees. promised_seconds is the delivery promise made at checkout, stored
    # per order (like the prices) so a later change to the promise can't rewrite
    # whether a past order arrived on time.
    confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None
    )
    accept_seconds: Mapped[int] = mapped_column(default=0)
    prep_seconds: Mapped[int] = mapped_column(default=0)
    delivery_seconds: Mapped[int] = mapped_column(default=0)
    promised_seconds: Mapped[int] = mapped_column(default=0)

    # Totals (server-computed). subtotal is the pre-discount sum of line
    # totals, discount is the total saved from applied deals. Total = subtotal - discount
    # + delivery_fee.
    subtotal: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    discount: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=Decimal("0.00"))
    delivery_fee: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    total: Mapped[Decimal] = mapped_column(Numeric(8, 2))

    # --- Currency ----------------------------------------------------------
    # The totals above are always in the base currency, so reporting never has
    # to care what the customer picked. These three record the charge itself:
    # which currency it was taken in, the rate at that moment, and the amount.
    # The rate is pinned per order rather than looked up on read, because
    # recomputing a March total at August's rate silently rewrites history.
    # The coupon presented at checkout, if any, and what it took off. Stored
    # as a snapshot: the code may later expire or be withdrawn, and a past
    # order's arithmetic still has to add up.
    coupon_code: Mapped[str | None] = mapped_column(String(32), default=None)
    coupon_discount: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=Decimal("0.00"))

    currency: Mapped[str] = mapped_column(String(3), default="USD")
    fx_rate: Mapped[Decimal] = mapped_column(Numeric(12, 6), default=Decimal("1"))
    total_charged: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0.00"))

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
    # The percentage is stored beside the title rather than baked into a
    # sentence, so the receipt can be rendered in whatever language the reader
    # is using instead of the one the phrase happened to be written in.
    discount: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=Decimal("0.00"))
    deal_label: Mapped[str | None] = mapped_column(String(120), default=None)
    deal_percent: Mapped[int | None] = mapped_column(default=None)
    # Image for the item as ordered, so order history renders without a join
    # back to a product that may since have been renamed or removed.
    image_url: Mapped[str] = mapped_column(String(500), default="")

    order: Mapped["Order"] = relationship(back_populates="items")
