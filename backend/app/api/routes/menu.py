"""Menu endpoints: categories, products (with filtering), and toppings.

Every response is rendered in the caller's language (see api/deps.get_language).
Names and descriptions come back already translated, so the client never has to
know which fields have a Hebrew twin.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_language
from app.core.database import get_db
from app.core.i18n import translated
from app.models.category import Category
from app.models.product import Product
from app.models.topping import Topping
from app.schemas.menu import CategoryOut, ProductDetailOut, ProductOut, ToppingOut

router = APIRouter(prefix="/menu", tags=["menu"])


def _category(category: Category, lang: str) -> CategoryOut:
    return CategoryOut(
        id=category.id,
        name=translated(category, "name", lang),
        slug=category.slug,
        sort_order=category.sort_order,
    )


def _product(product: Product, lang: str) -> ProductOut:
    return ProductOut(
        id=product.id,
        name=translated(product, "name", lang),
        slug=product.slug,
        description=translated(product, "description", lang),
        base_price=float(product.base_price),
        image_url=product.image_url,
        is_available=product.is_available,
        is_customizable=product.is_customizable,
        is_vegan=product.is_vegan,
        is_gluten_free=product.is_gluten_free,
        is_signature=product.is_signature,
        category_id=product.category_id,
    )


def _topping(topping: Topping, lang: str) -> ToppingOut:
    return ToppingOut(
        id=topping.id,
        name=translated(topping, "name", lang),
        slug=topping.slug,
        kind=topping.kind,
        price=float(topping.price),
        image_url=topping.image_url,
        is_available=topping.is_available,
        is_vegan=topping.is_vegan,
        is_gluten_free=topping.is_gluten_free,
    )


@router.get("/categories", response_model=list[CategoryOut])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    result = await db.execute(select(Category).order_by(Category.sort_order))
    return [_category(c, lang) for c in result.scalars()]


@router.get("/products", response_model=list[ProductOut])
async def list_products(
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
    category: str | None = Query(
        default=None, description="Filter by category slug, e.g. 'pizzas'"
    ),
    search: str | None = Query(default=None, description="Case-insensitive name search"),
    available_only: bool = Query(default=True),
    vegan: bool = Query(default=False, description="Only vegan items"),
    gluten_free: bool = Query(default=False, description="Only gluten-free items"),
    signature: bool = Query(
        default=False, description="Only the kitchen's own recipes, excluding Build Your Own"
    ),
):
    stmt = select(Product)

    if category:
        stmt = stmt.join(Category).where(Category.slug == category)
    if search:
        # Search both names regardless of the current language. Someone reading
        # the Hebrew menu may still type "margherita", and a Hebrew query
        # against the English column would silently return nothing.
        term = f"%{search}%"
        stmt = stmt.where(or_(Product.name.ilike(term), Product.name_he.ilike(term)))
    if available_only:
        stmt = stmt.where(Product.is_available.is_(True))
    if vegan:
        stmt = stmt.where(Product.is_vegan.is_(True))
    if gluten_free:
        stmt = stmt.where(Product.is_gluten_free.is_(True))
    if signature:
        stmt = stmt.where(Product.is_signature.is_(True))

    stmt = stmt.order_by(Product.category_id, Product.name)
    result = await db.execute(stmt)
    return [_product(p, lang) for p in result.scalars()]


@router.get("/products/{slug}", response_model=ProductDetailOut)
async def get_product(
    slug: str,
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    result = await db.execute(select(Product).where(Product.slug == slug))
    product = result.scalar_one_or_none()
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return ProductDetailOut(
        **_product(product, lang).model_dump(),
        default_topping_ids=[t.id for t in product.default_toppings],
    )


@router.get("/toppings", response_model=list[ToppingOut])
async def list_toppings(
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    result = await db.execute(
        select(Topping).where(Topping.is_available.is_(True)).order_by(Topping.kind, Topping.name)
    )
    return [_topping(t, lang) for t in result.scalars()]
