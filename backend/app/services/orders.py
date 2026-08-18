"""Order construction with authoritative, server-side pricing.

Prices are always recomputed from the database - the client's cart is treated as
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

    # Active deals drive per-line discounts. The best one wins, and they
    # never stack.
    now = datetime.now(UTC)
    active_deals = [
        d
        for d in (await db.execute(select(Deal))).scalars()
        if deals_service.is_active(d, now)
    ]

    gf_surcharge = Decimal(str(settings.gluten_free_surcharge))

    # First pass: price every line. Deals are applied afterwards, because an
    # offer gated behind a minimum spend can only be judged once the whole
    # basket is priced.
    priced: list[tuple[Product, OrderItem]] = []
    subtotal = Decimal("0.00")

    for item in payload.items:
        product = products.get(item.slug)
        if product is None or not product.is_available:
            raise CheckoutError(f"Item not available: {item.slug}")

        # A pizza's predefined toppings are already priced into its base - they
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
        subtotal += line_total

        priced.append(
            (
                product,
                OrderItem(
                    product_id=product.id,
                    name=product.name,
                    image_url=product.image_url,
                    unit_price=unit_price,
                    quantity=item.quantity,
                    line_total=line_total,
                    toppings=chosen,
                    gluten_free=item.gluten_free,
                ),
            )
        )

    # Second pass: work out which offers the finished basket has unlocked, then
    # apply the best one to each line.
    #
    # A quantity condition has to count only the items the offer applies to, so
    # "any two pizzas" is not unlocked by a pizza and two colas. That count is
    # per deal, which is why it is computed here rather than inside the service.
    unlocked = [
        deal
        for deal in active_deals
        if deals_service.unlocked_by(
            deal,
            subtotal,
            sum(
                item.quantity
                for product, item in priced
                if deals_service.matches_product(deal, product)
            ),
        )
    ]

    total_discount = Decimal("0.00")
    for product, order_item in priced:
        deal = deals_service.best_deal_for(product, unlocked)
        if deal is None:
            continue
        order_item.discount = deals_service.line_discount(
            order_item.line_total, deal.discount_percent
        )
        order_item.deal_label = f"{deal.discount_percent}% off - {deal.title}"
        total_discount += order_item.discount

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
        items=[item for _, item in priced],
    )
