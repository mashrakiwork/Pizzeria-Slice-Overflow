"""Menu endpoints: categories, products (with filtering), and toppings."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.category import Category
from app.models.product import Product
from app.models.topping import Topping
from app.schemas.menu import CategoryOut, ProductDetailOut, ProductOut, ToppingOut

router = APIRouter(prefix="/menu", tags=["menu"])


@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Category).order_by(Category.sort_order))
    return result.scalars().all()


@router.get("/products", response_model=list[ProductOut])
async def list_products(
    db: AsyncSession = Depends(get_db),
    category: str | None = Query(
        default=None, description="Filter by category slug, e.g. 'pizzas'"
    ),
    search: str | None = Query(default=None, description="Case-insensitive name search"),
    available_only: bool = Query(default=True),
    vegan: bool = Query(default=False, description="Only vegan items"),
    gluten_free: bool = Query(default=False, description="Only gluten-free items"),
):
    stmt = select(Product)

    if category:
        stmt = stmt.join(Category).where(Category.slug == category)
    if search:
        stmt = stmt.where(Product.name.ilike(f"%{search}%"))
    if available_only:
        stmt = stmt.where(Product.is_available.is_(True))
    if vegan:
        stmt = stmt.where(Product.is_vegan.is_(True))
    if gluten_free:
        stmt = stmt.where(Product.is_gluten_free.is_(True))

    stmt = stmt.order_by(Product.category_id, Product.name)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/products/{slug}", response_model=ProductDetailOut)
async def get_product(slug: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Product).where(Product.slug == slug))
    product = result.scalar_one_or_none()
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return ProductDetailOut(
        **ProductOut.model_validate(product).model_dump(),
        default_topping_ids=[t.id for t in product.default_toppings],
    )


@router.get("/toppings", response_model=list[ToppingOut])
async def list_toppings(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Topping).where(Topping.is_available.is_(True)).order_by(Topping.kind, Topping.name)
    )
    return result.scalars().all()
