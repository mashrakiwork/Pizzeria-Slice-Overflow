"""Request/response models for checkout and orders."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.order import OrderStatus, PaymentStatus
from app.schemas.common import UtcDatetime


class OrderItemIn(BaseModel):
    slug: str
    topping_ids: list[int] = Field(default_factory=list)
    quantity: int = Field(ge=1, le=50)
    gluten_free: bool = False


class DeliveryIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=6, max_length=32)
    address: str = Field(min_length=5, max_length=400)


class CheckoutIn(BaseModel):
    items: list[OrderItemIn] = Field(min_length=1)
    delivery: DeliveryIn
    #: What the customer wants to be charged in. Anything unsupported falls
    #: back to the base currency rather than failing the order.
    currency: str = "USD"
    #: An optional coupon code. Revalidated server-side, never trusted.
    coupon_code: str | None = None


class RushIn(BaseModel):
    """How far to fast-forward a demo order."""

    target: Literal["next", "delivered"] = "next"


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    image_url: str
    unit_price: float
    quantity: int
    line_total: float
    toppings: list[dict]
    gluten_free: bool
    discount: float
    deal_label: str | None
    deal_percent: int | None


class TrackingStop(BaseModel):
    """One stop on the delivery tracker."""

    key: str
    label: str
    detail: str
    at: UtcDatetime | None
    reached: bool
    current: bool


class TrackingOut(BaseModel):
    """Where an order is right now, derived from the clock at request time."""

    stage: OrderStatus
    stops: list[TrackingStop]
    #: The rider's position along the tracker, 0..1 (clamped at the door).
    progress: float
    #: Counts up past the promise - the clock does not stop at 30 minutes.
    elapsed_seconds: int
    eta_at: UtcDatetime | None
    promised_at: UtcDatetime | None
    #: Seconds left until the ETA; 0 once it has passed.
    seconds_to_eta: int
    is_late: bool
    #: How far past the promise this order lands, 0 when it is on time.
    late_by_seconds: int


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    number: str
    status: OrderStatus
    payment_status: PaymentStatus
    delivery_name: str
    delivery_phone: str
    delivery_address: str
    subtotal: float
    discount: float
    delivery_fee: float
    #: The coupon presented at checkout, if any, and what it took off.
    coupon_code: str | None
    coupon_discount: float
    total: float
    #: Totals above are in the base currency. These describe the actual charge:
    #: the currency it was taken in, the rate at that moment, and the amount.
    currency: str
    fx_rate: float
    total_charged: float
    created_at: UtcDatetime
    items: list[OrderItemOut]
    tracking: TrackingOut | None = None


class CheckoutOut(BaseModel):
    order: OrderOut
    client_secret: str
    publishable_key: str
    # True when the mock payment provider is in use (no Stripe keys configured).
    mock: bool
