"""A menu item: a pizza, drink, dessert, or side.

Products flagged is_customizable (pizzas) can be personalized with toppings in
the pizza builder; the base_price is the starting price before toppings.
"""

from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import Column, ForeignKey, Numeric, String, Table, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.category import Category
    from app.models.topping import Topping

# The toppings a customizable pizza ships with by default. Selecting the pizza in
# the builder pre-loads exactly these, which the customer can then add to/remove.
product_default_toppings = Table(
    "product_default_toppings",
    Base.metadata,
    Column("product_id", ForeignKey("products.id", ondelete="CASCADE"), primary_key=True),
    Column("topping_id", ForeignKey("toppings.id", ondelete="CASCADE"), primary_key=True),
)


class Product(Base, TimestampMixin):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    category_id: Mapped[int] = mapped_column(
        ForeignKey("categories.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    # Hebrew copy. Nullable so a new item can ship before it is translated,
    # falling back to the English rather than rendering an empty card.
    name_he: Mapped[str | None] = mapped_column(String(120), nullable=True, default=None)
    description_he: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    base_price: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    image_url: Mapped[str] = mapped_column(String(500), default="")
    is_available: Mapped[bool] = mapped_column(default=True)
    is_customizable: Mapped[bool] = mapped_column(default=False)
    # Dietary labels shown on the menu and used by the vegan / gluten-free filters.
    # For customizable pizzas, is_gluten_free means "a gluten-free crust is
    # available" (chosen in the builder), not that the default crust is GF.
    is_vegan: Mapped[bool] = mapped_column(default=False)
    is_gluten_free: Mapped[bool] = mapped_column(default=False)

    # Whether this is one of the kitchen's own recipes, for the home page's
    # signature carousel. Not the same as "is a pizza": Build Your Own is a
    # pizza and is the opposite of a signature, being the blank base you reach
    # for when none of the recipes is what you want. Curating that row is an
    # editorial decision, so it lives on the row rather than as a slug the
    # frontend has to know to exclude.
    is_signature: Mapped[bool] = mapped_column(default=False)

    category: Mapped["Category"] = relationship(back_populates="products")
    default_toppings: Mapped[list["Topping"]] = relationship(
        secondary=product_default_toppings, lazy="selectin"
    )
