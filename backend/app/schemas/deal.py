"""Response models for the deals API."""

from datetime import datetime

from pydantic import BaseModel


class DealProduct(BaseModel):
    slug: str
    name: str
    base_price: float
    discounted_price: float


class DealOut(BaseModel):
    id: int
    title: str
    description: str
    image_url: str
    discount_percent: int
    starts_at: datetime
    ends_at: datetime
    is_featured: bool
    is_active: bool
    # Seconds until the offer expires (None if not currently active). Drives the
    # live countdown on the frontend.
    seconds_remaining: int | None
    product: DealProduct | None
    # What the deal applies to, so the cart can preview the same discount the
    # server will charge. A deal targets a product (by slug) or a whole category.
    product_slug: str | None
    category_id: int | None
