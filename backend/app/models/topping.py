"""Pizza toppings available in the pizza builder."""

from decimal import Decimal
from enum import StrEnum

from sqlalchemy import Enum as SAEnum
from sqlalchemy import Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ToppingKind(StrEnum):
    cheese = "cheese"
    meat = "meat"
    veggie = "veggie"
    sauce = "sauce"


class Topping(Base):
    __tablename__ = "toppings"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    name_he: Mapped[str | None] = mapped_column(String(60), nullable=True, default=None)
    # Stable identity, independent of language. The builder picks each
    # topping's artwork from this: keying artwork on the display name meant
    # every sprite lookup missed the moment the menu was served in Hebrew, and
    # the pizza rendered as a plate of identical blobs.
    slug: Mapped[str] = mapped_column(String(60), unique=True, index=True, default="")
    kind: Mapped[ToppingKind] = mapped_column(SAEnum(ToppingKind, name="topping_kind"))
    price: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("0.00"))
    # Transparent PNG layer used to render the topping onto the pizza in the UI.
    image_url: Mapped[str] = mapped_column(String(500), default="")
    is_available: Mapped[bool] = mapped_column(default=True)
    # Dietary suitability. Drives builder blocking: a vegan pizza can't take a
    # non-vegan topping, and a gluten-free order can't take a non-GF one.
    is_vegan: Mapped[bool] = mapped_column(default=False)
    is_gluten_free: Mapped[bool] = mapped_column(default=True)
