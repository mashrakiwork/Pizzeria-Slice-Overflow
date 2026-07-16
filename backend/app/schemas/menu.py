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
    category_id: int


class ToppingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    kind: ToppingKind
    price: float
    image_url: str
    is_available: bool
