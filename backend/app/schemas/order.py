"""Request/response models for checkout and orders."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.order import OrderStatus, PaymentStatus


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


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    unit_price: float
    quantity: int
    line_total: float
    toppings: list[dict]
    gluten_free: bool
    discount: float
    deal_label: str | None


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
    total: float
    created_at: datetime
    items: list[OrderItemOut]


class CheckoutOut(BaseModel):
    order: OrderOut
    client_secret: str
    publishable_key: str
    # True when the mock payment provider is in use (no Stripe keys configured).
    mock: bool
