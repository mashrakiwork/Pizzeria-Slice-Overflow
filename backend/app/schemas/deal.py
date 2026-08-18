"""Response models for the deals API."""

from pydantic import BaseModel

from app.schemas.common import UtcDatetime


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
    starts_at: UtcDatetime
    ends_at: UtcDatetime
    is_featured: bool
    is_active: bool
    # Seconds until the offer stops applying (None if not currently active).
    # Drives the live countdown on the frontend. For a deal with a daypart this
    # is the end of today's window, not the end of the whole campaign.
    seconds_remaining: int | None
    product: DealProduct | None
    # What the deal applies to, so the cart can preview the same discount the
    # server will charge. A deal targets a product (by slug) or a whole category.
    product_slug: str | None
    category_id: int | None

    # --- Unlock conditions ---
    # Minimum basket the offer needs, if any. The cart uses this to show how
    # much further the customer is from unlocking it.
    min_subtotal: float | None
    # How many matching items the basket needs, for the quantity bundles.
    min_quantity: int | None
    # Hours of day the offer runs, in UTC, so clients can render them locally.
    daypart_start_hour: int | None
    daypart_end_hour: int | None
    # Prerendered summaries of the above, e.g. ["Orders over $40"].
    conditions: list[str]
