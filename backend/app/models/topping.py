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
    kind: Mapped[ToppingKind] = mapped_column(SAEnum(ToppingKind, name="topping_kind"))
    price: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("0.00"))
    # Transparent PNG layer used to render the topping onto the pizza in the UI.
    image_url: Mapped[str] = mapped_column(String(500), default="")
    is_available: Mapped[bool] = mapped_column(default=True)
