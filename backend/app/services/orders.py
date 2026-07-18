"""Order construction with authoritative, server-side pricing.

Prices are always recomputed from the database — the client's cart is treated as
a request, never as a source of truth for money.
"""

from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.deal import Deal
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.topping import Topping
from app.schemas.order import CheckoutIn
from app.services import deals as deals_service


class CheckoutError(ValueError):
    """Raised when a checkout request references invalid/unavailable items."""


async def build_order(db: AsyncSession, user_id: int, payload: CheckoutIn) -> Order:
    slugs = [item.slug for item in payload.items]
    products = {
        p.slug: p
        for p in (await db.execute(select(Product).where(Product.slug.in_(slugs)))).scalars()
    }

    topping_ids = {tid for item in payload.items for tid in item.topping_ids}
    toppings: dict[int, Topping] = {}
    if topping_ids:
        toppings = {
            t.id: t
            for t in (
                await db.execute(select(Topping).where(Topping.id.in_(topping_ids)))
            ).scalars()
        }

    # Active deals drive per-line discounts (best one wins; they never stack).
    now = datetime.now(UTC)
    active_deals = [
        d
        for d in (await db.execute(select(Deal))).scalars()
        if deals_service.is_active(d, now)
    ]

    gf_surcharge = Decimal(str(settings.gluten_free_surcharge))

    order_items: list[OrderItem] = []
    subtotal = Decimal("0.00")
    total_discount = Decimal("0.00")

    for item in payload.items:
        product = products.get(item.slug)
        if product is None or not product.is_available:
            raise CheckoutError(f"Item not available: {item.slug}")

        # A pizza's predefined toppings are already priced into its base — they
        # are included for free. Only toppings added beyond the defaults cost extra.
        default_ids = {t.id for t in product.default_toppings}

        chosen: list[dict] = []
        toppings_price = Decimal("0.00")
        for tid in item.topping_ids:
            topping = toppings.get(tid)
            if topping is None:
                raise CheckoutError(f"Unknown topping: {tid}")
            # Enforce the same dietary rules the builder shows, so a tampered
            # request can't sneak a non-vegan topping onto a vegan pizza, etc.
            if product.is_vegan and not topping.is_vegan:
                raise CheckoutError(f"{topping.name} is not vegan")
            if item.gluten_free and not topping.is_gluten_free:
                raise CheckoutError(f"{topping.name} is not gluten-free")
            included = tid in default_ids
            charge = Decimal("0.00") if included else topping.price
            chosen.append(
                {"name": topping.name, "price": float(charge), "included": included}
            )
            toppings_price += charge

        if chosen and not product.is_customizable:
            raise CheckoutError(f"{product.name} cannot be customized")

        if item.gluten_free and not (product.is_customizable and product.is_gluten_free):
            raise CheckoutError(f"{product.name} isn't available gluten-free")

        crust_surcharge = gf_surcharge if item.gluten_free else Decimal("0.00")
        unit_price = product.base_price + toppings_price + crust_surcharge
        line_total = unit_price * item.quantity

        deal = deals_service.best_deal_for(product, active_deals)
        discount = Decimal("0.00")
        deal_label: str | None = None
        if deal is not None:
            discount = deals_service.line_discount(line_total, deal.discount_percent)
            deal_label = f"{deal.discount_percent}% off · {deal.title}"

        subtotal += line_total
        total_discount += discount
        order_items.append(
            OrderItem(
                product_id=product.id,
                name=product.name,
                unit_price=unit_price,
                quantity=item.quantity,
                line_total=line_total,
                toppings=chosen,
                gluten_free=item.gluten_free,
                discount=discount,
                deal_label=deal_label,
            )
        )

    delivery_fee = Decimal(str(settings.delivery_fee))
    return Order(
        user_id=user_id,
        delivery_name=payload.delivery.name,
        delivery_phone=payload.delivery.phone,
        delivery_address=payload.delivery.address,
        subtotal=subtotal,
        discount=total_discount,
        delivery_fee=delivery_fee,
        total=subtotal - total_discount + delivery_fee,
        items=order_items,
    )
