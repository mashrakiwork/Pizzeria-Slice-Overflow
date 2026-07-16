"""Populate the database with a starter menu.

Run with:  python -m app.seed
Re-running clears the existing menu and reinserts it (safe for dev).

NOTE: image_url values use deterministic placeholder images for now. They are
replaced with curated, license-clear food photography (Unsplash / Pexels) during
the frontend phase.
"""

import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, select

from app.core.database import AsyncSessionLocal
from app.models.category import Category
from app.models.deal import Deal
from app.models.product import Product
from app.models.topping import Topping, ToppingKind


def img(slug: str) -> str:
    return f"https://picsum.photos/seed/{slug}/600/400"


CATEGORIES = [
    {"name": "Pizzas", "slug": "pizzas", "sort_order": 1},
    {"name": "Drinks", "slug": "drinks", "sort_order": 2},
    {"name": "Desserts", "slug": "desserts", "sort_order": 3},
    {"name": "Sides", "slug": "sides", "sort_order": 4},
]

# (category_slug, name, slug, description, base_price, customizable)
PRODUCTS = [
    ("pizzas", "Margherita", "margherita",
     "San Marzano tomato, fresh mozzarella, basil, olive oil.", "9.90", True),
    ("pizzas", "Pepperoni", "pepperoni",
     "Classic pepperoni with mozzarella and tomato sauce.", "11.90", True),
    ("pizzas", "Quattro Formaggi", "quattro-formaggi",
     "Mozzarella, gorgonzola, parmesan and feta.", "12.90", True),
    ("pizzas", "Veggie Supreme", "veggie-supreme",
     "Peppers, mushrooms, onions, olives and corn.", "12.50", True),
    ("pizzas", "BBQ Chicken", "bbq-chicken",
     "Grilled chicken, red onion, BBQ sauce and mozzarella.", "13.50", True),
    ("pizzas", "Hawaiian", "hawaiian",
     "Ham, pineapple and mozzarella. A classic debate-starter.", "12.00", True),

    ("drinks", "Coca-Cola", "coca-cola", "Chilled 330ml can.", "2.50", False),
    ("drinks", "Sprite", "sprite", "Chilled 330ml can.", "2.50", False),
    ("drinks", "Fresh Lemonade", "fresh-lemonade", "Housemade, lightly sweet.", "3.50", False),
    ("drinks", "Sparkling Water", "sparkling-water", "500ml bottle.", "2.00", False),
    ("drinks", "Orange Juice", "orange-juice", "Freshly squeezed, 330ml.", "3.90", False),

    ("desserts", "Tiramisu", "tiramisu",
     "Espresso-soaked ladyfingers, mascarpone, cocoa.", "5.90", False),
    ("desserts", "Chocolate Lava Cake", "chocolate-lava-cake",
     "Warm molten center, vanilla dusting.", "6.50", False),
    ("desserts", "New York Cheesecake", "cheesecake",
     "Creamy classic with berry coulis.", "5.90", False),

    ("sides", "Garlic Bread", "garlic-bread",
     "Wood-fired, garlic butter and herbs.", "4.50", False),
    ("sides", "Mozzarella Sticks", "mozzarella-sticks",
     "Six pieces with marinara dip.", "5.50", False),
    ("sides", "Caesar Salad", "caesar-salad",
     "Romaine, parmesan, croutons, Caesar dressing.", "6.90", False),
    ("sides", "Chicken Wings", "chicken-wings",
     "Eight wings, choice of buffalo or BBQ.", "7.90", False),
]

# (name, kind, price)
TOPPINGS = [
    ("Extra Mozzarella", ToppingKind.cheese, "1.20"),
    ("Parmesan", ToppingKind.cheese, "1.20"),
    ("Feta", ToppingKind.cheese, "1.40"),
    ("Gorgonzola", ToppingKind.cheese, "1.50"),
    ("Pepperoni", ToppingKind.meat, "1.80"),
    ("Ham", ToppingKind.meat, "1.60"),
    ("Bacon", ToppingKind.meat, "1.80"),
    ("Grilled Chicken", ToppingKind.meat, "2.00"),
    ("Salami", ToppingKind.meat, "1.80"),
    ("Mushrooms", ToppingKind.veggie, "1.00"),
    ("Onions", ToppingKind.veggie, "0.80"),
    ("Bell Peppers", ToppingKind.veggie, "1.00"),
    ("Black Olives", ToppingKind.veggie, "1.00"),
    ("Cherry Tomatoes", ToppingKind.veggie, "1.00"),
    ("Jalapeños", ToppingKind.veggie, "0.90"),
    ("Sweet Corn", ToppingKind.veggie, "0.80"),
    ("Spinach", ToppingKind.veggie, "1.00"),
    ("BBQ Sauce", ToppingKind.sauce, "0.60"),
    ("Garlic Sauce", ToppingKind.sauce, "0.60"),
]


async def seed() -> None:
    now = datetime.now(UTC)
    async with AsyncSessionLocal() as db:
        # Clear existing data (order matters due to foreign keys).
        await db.execute(delete(Deal))
        await db.execute(delete(Product))
        await db.execute(delete(Topping))
        await db.execute(delete(Category))
        await db.flush()

        categories: dict[str, Category] = {}
        for data in CATEGORIES:
            cat = Category(**data)
            db.add(cat)
            categories[cat.slug] = cat
        await db.flush()  # assign category IDs

        for cat_slug, name, slug, desc, price, customizable in PRODUCTS:
            db.add(
                Product(
                    category_id=categories[cat_slug].id,
                    name=name,
                    slug=slug,
                    description=desc,
                    base_price=Decimal(price),
                    image_url=img(slug),
                    is_available=True,
                    is_customizable=customizable,
                )
            )

        for name, kind, price in TOPPINGS:
            db.add(
                Topping(
                    name=name,
                    kind=kind,
                    price=Decimal(price),
                    image_url=img(f"topping-{name.lower().replace(' ', '-')}"),
                )
            )

        await db.flush()  # assign product IDs before linking deals

        # Look up a couple of products to attach product-specific deals.
        bbq = (
            await db.execute(select(Product).where(Product.slug == "bbq-chicken"))
        ).scalar_one()
        margherita = (
            await db.execute(select(Product).where(Product.slug == "margherita"))
        ).scalar_one()

        deals = [
            # Active now, featured, whole-menu style deal.
            Deal(
                title="Two-Pizza Tuesday",
                description="25% off every pizza, all day. Grab a friend.",
                image_url=img("deal-tuesday"),
                discount_percent=25,
                starts_at=now - timedelta(hours=6),
                ends_at=now + timedelta(days=3),
                is_featured=True,
            ),
            # Active now, tied to a specific product.
            Deal(
                title="BBQ Chicken Special",
                description="Our BBQ Chicken pizza, 20% off this week only.",
                image_url=img("deal-bbq"),
                discount_percent=20,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=5),
                product_id=bbq.id,
            ),
            # Upcoming — should be hidden until it starts.
            Deal(
                title="Weekend Margherita Madness",
                description="30% off the classic Margherita. Starts soon!",
                image_url=img("deal-weekend"),
                discount_percent=30,
                starts_at=now + timedelta(days=2),
                ends_at=now + timedelta(days=4),
                product_id=margherita.id,
            ),
            # Expired — proves offers disappear automatically once ended.
            Deal(
                title="Launch Week Giveaway",
                description="15% off everything to celebrate our opening.",
                image_url=img("deal-launch"),
                discount_percent=15,
                starts_at=now - timedelta(days=10),
                ends_at=now - timedelta(days=1),
            ),
        ]
        db.add_all(deals)

        await db.commit()

    print(
        f"Seeded {len(CATEGORIES)} categories, {len(PRODUCTS)} products, "
        f"{len(TOPPINGS)} toppings, 4 deals (2 active, 1 upcoming, 1 expired)."
    )


if __name__ == "__main__":
    asyncio.run(seed())
