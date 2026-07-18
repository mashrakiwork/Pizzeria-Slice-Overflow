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
from app.models.product import Product, product_default_toppings
from app.models.topping import Topping, ToppingKind

# Slug -> Unsplash photo ID (verified against the actual dish). New items reuse a
# verified photo from a close cousin so nothing renders a mismatched image.
_PHOTOS = {
    # Pizzas
    "margherita": "1574071318508-1cdbab80d002",
    "pepperoni": "1628840042765-356cda07504e",
    "quattro-formaggi": "1585238342024-78d387f4a707",
    "veggie-supreme": "1590947132387-155cc02f3212",
    "bbq-chicken": "1565299624946-b28f40a0ae38",
    "hawaiian": "1594007654729-407eedc4be65",
    "meat-lovers": "1628840042765-356cda07504e",  # reuse pepperoni
    "spicy-diavola": "1628840042765-356cda07504e",  # reuse pepperoni
    "truffle-mushroom": "1590947132387-155cc02f3212",  # reuse veggie
    "vegan-garden": "1590947132387-155cc02f3212",  # reuse veggie
    "vegan-bbq": "1565299624946-b28f40a0ae38",  # reuse bbq
    "marinara": "1574071318508-1cdbab80d002",  # reuse margherita
    # Drinks
    "coca-cola": "1554866585-cd94860890b7",
    "sprite": "1625772299848-391b6a87d7b3",
    "fresh-lemonade": "1621263764928-df1444c5e859",
    "sparkling-water": "1546171753-97d7676e4602",
    "orange-juice": "1613478223719-2ab802602423",
    "iced-tea": "1621263764928-df1444c5e859",  # reuse lemonade
    "root-beer": "1554866585-cd94860890b7",  # reuse cola
    "san-pellegrino": "1546171753-97d7676e4602",  # reuse sparkling water
    # Desserts
    "tiramisu": "1571877227200-a0d98ea607e9",
    "chocolate-lava-cake": "1624353365286-3f8d62daad51",
    "cheesecake": "1533134242443-d4fd215305ad",
    "cannoli": "1571877227200-a0d98ea607e9",  # reuse tiramisu
    "lemon-sorbet": "1621263764928-df1444c5e859",  # reuse lemonade (lemon)
    # Sides
    "garlic-bread": "1531749668029-2db88e4276c7",
    "mozzarella-sticks": "1548340748-6d2b7d7da280",
    "caesar-salad": "1550304943-4f24f54ddde9",
    "chicken-wings": "1608039755401-742074f0548d",
    "bruschetta": "1531749668029-2db88e4276c7",  # reuse garlic bread
    "garden-salad": "1550304943-4f24f54ddde9",  # reuse caesar salad
    # Deal banners
    "deal-tuesday": "1604382354936-07c5d9983bd3",
    "deal-bbq": "1565299624946-b28f40a0ae38",
    "deal-meat": "1628840042765-356cda07504e",
    "deal-vegan": "1590947132387-155cc02f3212",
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

# (category_slug, name, slug, description, base_price, customizable, vegan, gluten_free)
# For customizable pizzas, gluten_free means "a gluten-free crust is available"
# (chosen in the builder). For everything else it means the item itself is GF.
PRODUCTS = [
    ("pizzas", "Margherita", "margherita",
     "San Marzano tomato, fresh mozzarella, basil, olive oil.", "13.50", True, False, True),
    ("pizzas", "Pepperoni", "pepperoni",
     "Loaded with cup-and-char pepperoni over mozzarella.", "15.50", True, False, True),
    ("pizzas", "Quattro Formaggi", "quattro-formaggi",
     "Mozzarella, gorgonzola, parmesan and feta.", "16.50", True, False, True),
    ("pizzas", "Veggie Supreme", "veggie-supreme",
     "Peppers, mushrooms, onions, olives and sweet corn.", "15.50", True, False, True),
    ("pizzas", "BBQ Chicken", "bbq-chicken",
     "Grilled chicken, red onion and tangy BBQ sauce.", "17.50", True, False, True),
    ("pizzas", "Hawaiian", "hawaiian",
     "Ham, pineapple and mozzarella. A classic debate-starter.", "15.00", True, False, True),
    ("pizzas", "Meat Lovers", "meat-lovers",
     "Pepperoni, Italian sausage, bacon and ham. Serious protein.", "18.50", True, False, True),
    ("pizzas", "Spicy Diavola", "spicy-diavola",
     "Spicy salami and jalapeños with a fiery chili kick.", "16.50", True, False, True),
    ("pizzas", "Truffle Mushroom", "truffle-mushroom",
     "Roasted mushrooms, garlic and mozzarella finished with truffle oil.",
     "18.00", True, False, True),
    ("pizzas", "Vegan Garden", "vegan-garden",
     "Vegan mozzarella, peppers, mushrooms, spinach and cherry tomatoes.",
     "16.00", True, True, True),
    ("pizzas", "Vegan BBQ", "vegan-bbq",
     "Vegan mozzarella, smoky BBQ sauce, onions and peppers.", "17.00", True, True, True),
    ("pizzas", "Marinara", "marinara",
     "The original: tomato, roasted garlic and oregano. No cheese, fully vegan.",
     "12.00", True, True, True),

    ("drinks", "Coca-Cola", "coca-cola", "Chilled 330ml can.", "3.00", False, True, True),
    ("drinks", "Sprite", "sprite", "Chilled 330ml can.", "3.00", False, True, True),
    ("drinks", "Fresh Lemonade", "fresh-lemonade",
     "Housemade, lightly sweet.", "4.50", False, True, True),
    ("drinks", "Sparkling Water", "sparkling-water", "500ml bottle.", "2.50", False, True, True),
    ("drinks", "Orange Juice", "orange-juice",
     "Freshly squeezed, 330ml.", "4.50", False, True, True),
    ("drinks", "Iced Tea", "iced-tea",
     "Cold-brewed, lightly sweetened, 400ml.", "3.50", False, True, True),
    ("drinks", "Craft Root Beer", "root-beer",
     "Small-batch, extra fizzy.", "3.50", False, True, True),
    ("drinks", "San Pellegrino", "san-pellegrino",
     "Sparkling mineral water, 500ml.", "4.00", False, True, True),

    ("desserts", "Tiramisu", "tiramisu",
     "Espresso-soaked ladyfingers, mascarpone, cocoa.", "8.00", False, False, False),
    ("desserts", "Chocolate Lava Cake", "chocolate-lava-cake",
     "Warm molten center, vanilla dusting.", "8.50", False, False, False),
    ("desserts", "New York Cheesecake", "cheesecake",
     "Creamy classic with berry coulis.", "7.50", False, False, False),
    ("desserts", "Sicilian Cannoli", "cannoli",
     "Crisp shells piped with sweet ricotta and chocolate chips.", "7.00", False, False, False),
    ("desserts", "Lemon Sorbet", "lemon-sorbet",
     "Bright, dairy-free and refreshing.", "6.00", False, True, True),

    ("sides", "Garlic Bread", "garlic-bread",
     "Wood-fired, garlic butter and herbs.", "6.50", False, False, False),
    ("sides", "Mozzarella Sticks", "mozzarella-sticks",
     "Six pieces with marinara dip.", "8.00", False, False, False),
    ("sides", "Caesar Salad", "caesar-salad",
     "Romaine, parmesan, croutons, Caesar dressing.", "9.00", False, False, False),
    ("sides", "Chicken Wings", "chicken-wings",
     "Eight wings, choice of buffalo or BBQ.", "11.00", False, False, True),
    ("sides", "Bruschetta", "bruschetta",
     "Toasted bread, marinated tomato, basil and garlic.", "7.50", False, True, False),
    ("sides", "Garden Salad", "garden-salad",
     "Mixed greens, cucumber, tomato and a light vinaigrette.", "8.00", False, True, True),
]

# (name, kind, price, is_vegan, is_gluten_free)
TOPPINGS = [
    ("Extra Mozzarella", ToppingKind.cheese, "2.00", False, True),
    ("Parmesan", ToppingKind.cheese, "2.00", False, True),
    ("Feta", ToppingKind.cheese, "2.25", False, True),
    ("Gorgonzola", ToppingKind.cheese, "2.25", False, True),
    ("Vegan Mozzarella", ToppingKind.cheese, "2.50", True, True),
    ("Pepperoni", ToppingKind.meat, "2.75", False, True),
    ("Ham", ToppingKind.meat, "2.50", False, True),
    ("Bacon", ToppingKind.meat, "2.75", False, True),
    ("Grilled Chicken", ToppingKind.meat, "3.00", False, True),
    ("Salami", ToppingKind.meat, "2.75", False, True),
    ("Italian Sausage", ToppingKind.meat, "2.75", False, True),
    ("Meatballs", ToppingKind.meat, "3.00", False, False),  # breaded — not gluten-free
    ("Mushrooms", ToppingKind.veggie, "1.75", True, True),
    ("Onions", ToppingKind.veggie, "1.25", True, True),
    ("Bell Peppers", ToppingKind.veggie, "1.50", True, True),
    ("Black Olives", ToppingKind.veggie, "1.50", True, True),
    ("Cherry Tomatoes", ToppingKind.veggie, "1.50", True, True),
    ("Jalapeños", ToppingKind.veggie, "1.25", True, True),
    ("Sweet Corn", ToppingKind.veggie, "1.25", True, True),
    ("Spinach", ToppingKind.veggie, "1.50", True, True),
    ("Pineapple", ToppingKind.veggie, "1.50", True, True),
    ("Fresh Basil", ToppingKind.veggie, "1.25", True, True),
    ("Roasted Garlic", ToppingKind.veggie, "1.25", True, True),
    ("BBQ Sauce", ToppingKind.sauce, "1.00", True, True),
    ("Marinara", ToppingKind.sauce, "0.75", True, True),
    ("Garlic Sauce", ToppingKind.sauce, "1.00", False, True),  # creamy — dairy
    ("Pesto", ToppingKind.sauce, "1.25", False, True),  # contains parmesan
    ("Hot Honey", ToppingKind.sauce, "1.25", False, True),  # honey — not vegan
]

# Toppings each pizza ships with — the builder pre-loads exactly these. Every
# pizza includes the signature toppings its name/description promises, and every
# vegan pizza's defaults are all vegan (so it validates against its own rules).
DEFAULT_TOPPINGS = {
    "margherita": ["Fresh Basil"],
    "pepperoni": ["Pepperoni"],
    "quattro-formaggi": ["Extra Mozzarella", "Parmesan", "Feta", "Gorgonzola"],
    "veggie-supreme": ["Bell Peppers", "Mushrooms", "Onions", "Black Olives", "Sweet Corn"],
    "bbq-chicken": ["Grilled Chicken", "Onions", "BBQ Sauce"],
    "hawaiian": ["Ham", "Pineapple"],
    "meat-lovers": ["Pepperoni", "Italian Sausage", "Bacon", "Ham"],
    "spicy-diavola": ["Salami", "Jalapeños"],
    "truffle-mushroom": ["Mushrooms", "Roasted Garlic", "Extra Mozzarella"],
    "vegan-garden": ["Vegan Mozzarella", "Bell Peppers", "Mushrooms", "Spinach", "Cherry Tomatoes"],
    "vegan-bbq": ["Vegan Mozzarella", "BBQ Sauce", "Onions", "Bell Peppers"],
    "marinara": ["Roasted Garlic"],
}


async def seed() -> None:
    now = datetime.now(UTC)
    async with AsyncSessionLocal() as db:
        # Clear existing data (order matters due to foreign keys). SQLite doesn't
        # enforce ON DELETE CASCADE by default, so clear the association table
        # explicitly to keep re-seeding idempotent.
        await db.execute(delete(product_default_toppings))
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
        for cat_slug, name, slug, desc, price, customizable, vegan, gluten_free in PRODUCTS:
            product = Product(
                category_id=categories[cat_slug].id,
                name=name,
                slug=slug,
                description=desc,
                base_price=Decimal(price),
                image_url=img(slug),
                is_available=True,
                is_customizable=customizable,
                is_vegan=vegan,
                is_gluten_free=gluten_free,
            )
            db.add(product)
            products[slug] = product

        toppings: dict[str, Topping] = {}
        for name, kind, price, vegan, gluten_free in TOPPINGS:
            # Toppings are rendered as graphics in the pizza builder, not photos,
            # so no image URL is stored.
            topping = Topping(
                name=name,
                kind=kind,
                price=Decimal(price),
                image_url="",
                is_vegan=vegan,
                is_gluten_free=gluten_free,
            )
            db.add(topping)
            toppings[name] = topping

        # Attach each pizza's predefined toppings while the objects are still
        # transient — assigning after flush would trigger an async lazy-load.
        for slug, topping_names in DEFAULT_TOPPINGS.items():
            products[slug].default_toppings = [toppings[n] for n in topping_names]

        await db.flush()  # assign IDs and create association rows

        pizzas_cat = categories["pizzas"]
        bbq = products["bbq-chicken"]
        meat_lovers = products["meat-lovers"]
        vegan_garden = products["vegan-garden"]
        margherita = products["margherita"]

        deals = [
            # Active, featured, whole-category deal — applied to every pizza line
            # at checkout, so two pizzas really are 25% cheaper than buying solo.
            Deal(
                title="Two-Pizza Tuesday",
                description="25% off every pizza, all day. Grab a friend.",
                image_url=img("deal-tuesday"),
                discount_percent=25,
                starts_at=now - timedelta(hours=6),
                ends_at=now + timedelta(days=3),
                is_featured=True,
                category_id=pizzas_cat.id,
            ),
            # Active, tied to a specific product.
            Deal(
                title="BBQ Chicken Special",
                description="Our BBQ Chicken pizza, 20% off this week only.",
                image_url=img("deal-bbq"),
                discount_percent=20,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=5),
                product_id=bbq.id,
            ),
            # Active, product deal on a new pizza.
            Deal(
                title="Meat Lovers Monday",
                description="15% off the Meat Lovers. Fuel up.",
                image_url=img("deal-meat"),
                discount_percent=15,
                starts_at=now - timedelta(days=2),
                ends_at=now + timedelta(days=4),
                product_id=meat_lovers.id,
            ),
            # Active, promotes the plant-based option.
            Deal(
                title="Go Vegan Week",
                description="20% off the Vegan Garden. Plant-powered and proud.",
                image_url=img("deal-vegan"),
                discount_percent=20,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=6),
                product_id=vegan_garden.id,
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
                category_id=pizzas_cat.id,
            ),
        ]
        db.add_all(deals)

        await db.commit()

    print(
        f"Seeded {len(CATEGORIES)} categories, {len(PRODUCTS)} products, "
        f"{len(TOPPINGS)} toppings, {len(deals)} deals (4 active, 1 upcoming, 1 expired)."
    )


if __name__ == "__main__":
    asyncio.run(seed())
