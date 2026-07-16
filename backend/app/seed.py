"""Populate the database with a starter menu.

Run with:  python -m app.seed
Re-running clears the existing menu and reinserts it (safe for dev).

All product/deal imagery is curated, license-clear food photography from
Unsplash (free for commercial use, no attribution required). Every photo ID
below was visually verified to match the item it represents. See CREDITS.md.
"""

import asyncio
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete

from app.core.database import AsyncSessionLocal
from app.models.category import Category
from app.models.deal import Deal
from app.models.product import Product
from app.models.topping import Topping, ToppingKind

# Slug -> Unsplash photo ID (verified against the actual dish).
_PHOTOS = {
    # Pizzas
    "margherita": "1574071318508-1cdbab80d002",
    "pepperoni": "1628840042765-356cda07504e",
    "quattro-formaggi": "1585238342024-78d387f4a707",
    "veggie-supreme": "1590947132387-155cc02f3212",
    "bbq-chicken": "1565299624946-b28f40a0ae38",
    "hawaiian": "1594007654729-407eedc4be65",
    # Drinks
    "coca-cola": "1554866585-cd94860890b7",
    "sprite": "1625772299848-391b6a87d7b3",
    "fresh-lemonade": "1621263764928-df1444c5e859",
    "sparkling-water": "1546171753-97d7676e4602",
    "orange-juice": "1613478223719-2ab802602423",
    # Desserts
    "tiramisu": "1571877227200-a0d98ea607e9",
    "chocolate-lava-cake": "1624353365286-3f8d62daad51",
    "cheesecake": "1533134242443-d4fd215305ad",
    # Sides
    "garlic-bread": "1531749668029-2db88e4276c7",
    "mozzarella-sticks": "1548340748-6d2b7d7da280",
    "caesar-salad": "1550304943-4f24f54ddde9",
    "chicken-wings": "1608039755401-742074f0548d",
    # Deal banners
    "deal-tuesday": "1604382354936-07c5d9983bd3",
    "deal-bbq": "1565299624946-b28f40a0ae38",
    "deal-weekend": "1574071318508-1cdbab80d002",
    "deal-launch": "1513104890138-7c749659a591",
}

# A safe, appetizing fallback (the hero pizza) if a slug is ever missing.
_FALLBACK_PHOTO = "1513104890138-7c749659a591"


def img(slug: str) -> str:
    photo_id = _PHOTOS.get(slug, _FALLBACK_PHOTO)
    return f"https://images.unsplash.com/photo-{photo_id}?w=800&q=70&auto=format&fit=crop"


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

# Toppings each pizza ships with. The builder pre-loads exactly these when a
# pizza is selected. Margherita is intentionally "clean" (just its base).
DEFAULT_TOPPINGS = {
    "margherita": [],
    "pepperoni": ["Pepperoni"],
    "quattro-formaggi": ["Extra Mozzarella", "Parmesan", "Feta", "Gorgonzola"],
    "veggie-supreme": ["Bell Peppers", "Mushrooms", "Onions", "Black Olives", "Sweet Corn"],
    "bbq-chicken": ["Grilled Chicken", "Onions", "BBQ Sauce"],
    "hawaiian": ["Ham"],
}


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

        products: dict[str, Product] = {}
        for cat_slug, name, slug, desc, price, customizable in PRODUCTS:
            product = Product(
                category_id=categories[cat_slug].id,
                name=name,
                slug=slug,
                description=desc,
                base_price=Decimal(price),
                image_url=img(slug),
                is_available=True,
                is_customizable=customizable,
            )
            db.add(product)
            products[slug] = product

        toppings: dict[str, Topping] = {}
        for name, kind, price in TOPPINGS:
            # Toppings are rendered as graphics in the pizza builder, not photos,
            # so no image URL is stored.
            topping = Topping(name=name, kind=kind, price=Decimal(price), image_url="")
            db.add(topping)
            toppings[name] = topping

        # Attach each pizza's predefined toppings while the objects are still
        # transient — assigning after flush would trigger an async lazy-load.
        for slug, topping_names in DEFAULT_TOPPINGS.items():
            products[slug].default_toppings = [toppings[n] for n in topping_names]

        await db.flush()  # assign IDs and create association rows

        bbq = products["bbq-chicken"]
        margherita = products["margherita"]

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
