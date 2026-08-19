"""Pydantic response models for the menu API."""

from pydantic import BaseModel, ConfigDict

from app.models.topping import ToppingKind


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    sort_order: int


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str
    base_price: float
    image_url: str
    is_available: bool
    is_customizable: bool
    is_vegan: bool
    is_gluten_free: bool
    #: One of the kitchen's own recipes, as opposed to the build-your-own base.
    is_signature: bool
    category_id: int


class ProductDetailOut(ProductOut):
    # IDs of the toppings this pizza ships with, the builder pre-selects these.
    default_topping_ids: list[int]


class ToppingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    #: Language-independent identity, used by the client to pick artwork.
    slug: str
    kind: ToppingKind
    price: float
    image_url: str
    is_available: bool
    is_vegan: bool
    is_gluten_free: bool
