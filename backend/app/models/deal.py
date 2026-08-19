"""Promotional deals / offers with a validity window and unlock conditions.

Whether a deal is currently active is derived from starts_at / ends_at at read
time, so offers appear and expire automatically without any background job
mutating rows. An optional linked product lets a deal discount a specific item.

A discount that always applies is not a deal, it is just a lower price, so
broad offers carry a *condition*: a minimum basket (`min_subtotal`) and/or a
daypart window (`daypart_start_hour`/`daypart_end_hour`, a lunch rush or a
late-night special). Narrow offers on a single product need neither.
"""

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.category import Category
    from app.models.product import Product


class Deal(Base, TimestampMixin):
    __tablename__ = "deals"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    title_he: Mapped[str | None] = mapped_column(String(120), nullable=True, default=None)
    description_he: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    image_url: Mapped[str] = mapped_column(String(500), default="")
    discount_percent: Mapped[int] = mapped_column()  # 0-100
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    is_featured: Mapped[bool] = mapped_column(default=False)

    # A deal targets EITHER a single product or a whole category (e.g. "15% off
    # every pizza"). At checkout the best applicable deal is applied per line.
    product_id: Mapped[int | None] = mapped_column(
        ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    product: Mapped["Product | None"] = relationship(lazy="selectin")

    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="SET NULL"), nullable=True
    )
    category: Mapped["Category | None"] = relationship(lazy="selectin")

    # --- Unlock conditions (all optional) ---------------------------------
    # Basket size the order must reach before the offer applies. Keeps a
    # category-wide discount from being free money on a single cheap item.
    min_subtotal: Mapped[Decimal | None] = mapped_column(
        Numeric(8, 2), nullable=True, default=None
    )
    # How many matching items the basket needs. This is what makes a bundle a
    # bundle: "any two pizzas" discounts how much you order rather than what,
    # which is the shape most pizzerias actually use.
    min_quantity: Mapped[int | None] = mapped_column(nullable=True, default=None)
    # Hours of the day (UTC, 0-23) the offer runs between. The end hour is
    # exclusive, and a window may wrap past midnight (e.g. 21 -> 2). Clients
    # render these in the viewer's own timezone.
    daypart_start_hour: Mapped[int | None] = mapped_column(nullable=True, default=None)
    daypart_end_hour: Mapped[int | None] = mapped_column(nullable=True, default=None)
