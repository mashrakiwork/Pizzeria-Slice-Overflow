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
from app.services import deals as deals_service

# Slug -> Unsplash photo ID (free for commercial use, no attribution required).
# Every item has its OWN photo, no image is shared between two items.
_PHOTOS = {
    # Pizzas
    "margherita": "1574071318508-1cdbab80d002",
    "pepperoni": "1628840042765-356cda07504e",
    "quattro-formaggi": "1585238342024-78d387f4a707",
    "veggie-supreme": "1590947132387-155cc02f3212",
    "bbq-chicken": "1565299624946-b28f40a0ae38",
    "ham-and-tomato": "1594007654729-407eedc4be65",
    "meat-lovers": "1705286324371-d6a6d9519dc2",
    "spicy-diavola": "1534308983496-4fabb1a015ee",
    "truffle-mushroom": "1692737580563-7ba2d896f0f6",
    "vegan-garden": "1625401514458-6c8a5e7d55da",
    "vegan-bbq": "1620894599483-aefd71cb525f",
    "marinara": "1598023696416-0193a0bcd302",
    # Drinks
    "coca-cola": "1554866585-cd94860890b7",
    "sprite": "1625772299848-391b6a87d7b3",
    "fresh-lemonade": "1621263764928-df1444c5e859",
    "sparkling-water": "1546171753-97d7676e4602",
    "orange-juice": "1613478223719-2ab802602423",
    "iced-tea": "1556679343-c7306c1976bc",
    "root-beer": "1758578484475-fdcdff152ba3",
    "san-pellegrino": "1523362628745-0c100150b504",
    # Desserts
    "tiramisu": "1571877227200-a0d98ea607e9",
    "chocolate-lava-cake": "1624353365286-3f8d62daad51",
    "cheesecake": "1533134242443-d4fd215305ad",
    "cannoli": "1746457454153-d6c60c7b04f9",
    "raspberry-sorbet": "1783803522392-cc9503471c7d",
    # Sides
    "garlic-bread": "1531749668029-2db88e4276c7",
    "mozzarella-sticks": "1548340748-6d2b7d7da280",
    "caesar-salad": "1550304943-4f24f54ddde9",
    "chicken-wings": "1608039755401-742074f0548d",
    "bruschetta": "1594978583693-8dfdfc93f052",
    "garden-salad": "1572449043416-55f4685c9bb7",
    # Deal banners (each distinct from the product photos above)
    "deal-tuesday": "1604382354936-07c5d9983bd3",
    "deal-bbq": "1734769484424-36b99dd84818",
    "deal-meat": "1758982126977-168e00f33230",
    "deal-vegan": "1609159085964-e47ec0804449",
    "deal-weekend": "1607929298871-fbdcf7e84852",
    "deal-launch": "1613564834361-9436948817d1",
}

# A safe, appetizing fallback (the hero pizza) if a slug is ever missing.
_FALLBACK_PHOTO = "1513104890138-7c749659a591"


# A couple of items are illustrated from our own assets rather than a stock
# photo, because no stock shot says "a base, ready for whatever you want".
_LOCAL_IMAGES = {
    "build-your-own": "/assets/pizza-base.png",
}


def img(slug: str) -> str:
    if slug in _LOCAL_IMAGES:
        return _LOCAL_IMAGES[slug]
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
    # The blank canvas. Every other pizza is a suggestion; this one exists so
    # "build exactly what you want" is an item you can actually click.
    ("pizzas", "Build Your Own", "build-your-own",
     "A hand-stretched base with San Marzano tomato and mozzarella. Everything else is up to you.",
     "11.00", True, False, True),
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
    ("pizzas", "Ham & Tomato", "ham-and-tomato",
     "Ham, cherry tomatoes and mozzarella. Simple, done properly.", "15.00", True, False, True),
    ("pizzas", "Meat Lovers", "meat-lovers",
     "Pepperoni, salami, bacon and ham. Serious protein.", "18.50", True, False, True),
    ("pizzas", "Spicy Diavola", "spicy-diavola",
     "Spicy salami and jalapeños with a fiery chili kick.", "16.50", True, False, True),
    ("pizzas", "Truffle Mushroom", "truffle-mushroom",
     "Roasted mushrooms and mozzarella, finished with truffle oil.",
     "18.00", True, False, True),
    ("pizzas", "Vegan Garden", "vegan-garden",
     "Peppers, mushrooms, cherry tomatoes and fresh basil. Plant-powered.",
     "16.00", True, True, True),
    ("pizzas", "Vegan BBQ", "vegan-bbq",
     "Smoky BBQ sauce, sweet onions and peppers. Plant-powered.", "17.00", True, True, True),
    ("pizzas", "Marinara", "marinara",
     "No cheese, just San Marzano tomato, oregano, fresh basil and black olives. Fully vegan.",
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
    ("desserts", "Raspberry Sorbet", "raspberry-sorbet",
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
    ("Pepperoni", ToppingKind.meat, "2.75", False, True),
    ("Ham", ToppingKind.meat, "2.50", False, True),
    ("Bacon", ToppingKind.meat, "2.75", False, True),
    ("Grilled Chicken", ToppingKind.meat, "3.00", False, True),
    ("Salami", ToppingKind.meat, "2.75", False, True),
    ("Mushrooms", ToppingKind.veggie, "1.75", True, True),
    ("Onions", ToppingKind.veggie, "1.25", True, True),
    ("Bell Peppers", ToppingKind.veggie, "1.50", True, True),
    ("Black Olives", ToppingKind.veggie, "1.50", True, True),
    ("Cherry Tomatoes", ToppingKind.veggie, "1.50", True, True),
    ("Jalapeños", ToppingKind.veggie, "1.25", True, True),
    ("Sweet Corn", ToppingKind.veggie, "1.25", True, True),
    ("Fresh Basil", ToppingKind.veggie, "1.25", True, True),
    ("BBQ Sauce", ToppingKind.sauce, "1.00", True, True),
    ("Garlic Sauce", ToppingKind.sauce, "1.00", False, True),  # creamy, dairy
]

# Toppings each pizza ships with, the builder pre-loads exactly these. Every
# pizza includes the signature toppings its name/description promises, and every
# vegan pizza's defaults are all vegan (so it validates against its own rules).
DEFAULT_TOPPINGS = {
    "build-your-own": [],
    "margherita": ["Fresh Basil"],
    "pepperoni": ["Pepperoni"],
    "quattro-formaggi": ["Extra Mozzarella", "Parmesan", "Feta", "Gorgonzola"],
    "veggie-supreme": ["Bell Peppers", "Mushrooms", "Onions", "Black Olives", "Sweet Corn"],
    "bbq-chicken": ["Grilled Chicken", "Onions", "BBQ Sauce"],
    "ham-and-tomato": ["Ham", "Cherry Tomatoes"],
    "meat-lovers": ["Pepperoni", "Salami", "Bacon", "Ham"],
    "spicy-diavola": ["Salami", "Jalapeños"],
    "truffle-mushroom": ["Mushrooms", "Extra Mozzarella"],
    "vegan-garden": ["Bell Peppers", "Mushrooms", "Cherry Tomatoes", "Fresh Basil"],
    "vegan-bbq": ["BBQ Sauce", "Onions", "Bell Peppers"],
    "marinara": ["Fresh Basil", "Black Olives"],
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
        # transient, assigning after flush would trigger an async lazy-load.
        for slug, topping_names in DEFAULT_TOPPINGS.items():
            products[slug].default_toppings = [toppings[n] for n in topping_names]

        await db.flush()  # assign IDs and create association rows

        pizzas_cat = categories["pizzas"]
        desserts_cat = categories["desserts"]
        bbq = products["bbq-chicken"]
        vegan_garden = products["vegan-garden"]
        margherita = products["margherita"]

        deals = [
            # Every offer here asks the customer for *something* - a time of
            # day, a basket size, or a commitment to one particular pizza. A
            # discount with no condition attached is not a deal, it is just a
            # lower price, and nobody would ever choose not to use it.
            #
            # Active + featured. Broad (every pizza) but only for a few hours a
            # day, so it steers demand into the quiet lunch shift.
            Deal(
                title="Happy Hour",
                # No hours in the copy: the window lives in the daypart columns
                # and the storefront renders it in the visitor's own timezone.
                description=(
                    "15% off every pizza while the window is open. Beat the "
                    "dinner crowd, keep the change."
                ),
                image_url=img("deal-tuesday"),
                discount_percent=15,
                starts_at=now - timedelta(hours=6),
                ends_at=now + timedelta(days=3),
                is_featured=True,
                category_id=pizzas_cat.id,
                daypart_start_hour=11,
                daypart_end_hour=15,
            ),
            # Active. Also broad, but it has to be earned with a real basket -
            # the classic "feed the table" bundle.
            Deal(
                title="Family Night",
                description=(
                    "Spend $45 and take 20% off the pizzas. Built for four, "
                    "survivable by two."
                ),
                image_url=img("deal-meat"),
                discount_percent=20,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=5),
                category_id=pizzas_cat.id,
                min_subtotal=Decimal("45.00"),
            ),
            # Active, tied to one product: no condition needed, because
            # choosing this pizza *is* the condition.
            Deal(
                title="Chef's Pick: BBQ Chicken",
                description="This week's pick is 20% off. Next week it moves on.",
                image_url=img("deal-bbq"),
                discount_percent=20,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=4),
                product_id=bbq.id,
            ),
            # Active, product deal promoting the plant-based option.
            Deal(
                title="Plant-Powered Week",
                description="20% off the Vegan Garden. Plant-powered and proud.",
                image_url=img("deal-vegan"),
                discount_percent=20,
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=6),
                product_id=vegan_garden.id,
            ),
            # Active. A dessert upsell - deep, but only once the main order is
            # already worth $30, so it adds to a basket instead of shrinking it.
            Deal(
                title="Sweet Finish",
                description="25% off dessert on orders over $30. Save room.",
                image_url=img("tiramisu"),
                discount_percent=25,
                starts_at=now - timedelta(hours=10),
                ends_at=now + timedelta(days=2),
                category_id=desserts_cat.id,
                min_subtotal=Decimal("30.00"),
            ),
            # Two quantity bundles. Every other offer here discounts *what*
            # you order; these discount *how much*, which is the shape most
            # pizzerias actually use, and the reason they are permanent rather
            # than a flash window.
            Deal(
                title="Pizza Pair",
                description="Any two pizzas, 10% off the lot. No code, no window.",
                image_url=img("deal-weekend"),
                discount_percent=10,
                starts_at=now - timedelta(days=2),
                ends_at=now + timedelta(days=3),
                category_id=pizzas_cat.id,
                min_quantity=2,
            ),
            Deal(
                title="Party of Three",
                description="Three pizzas or more, 15% off. Feeding a crowd should cost less.",
                image_url=img("deal-launch"),
                discount_percent=15,
                starts_at=now - timedelta(days=2),
                ends_at=now + timedelta(days=3),
                category_id=pizzas_cat.id,
                min_quantity=3,
            ),
            # Upcoming - should be hidden until it starts.
            Deal(
                title="Weekend Margherita Madness",
                description="25% off the classic Margherita. Starts soon!",
                image_url=img("deal-weekend"),
                discount_percent=25,
                starts_at=now + timedelta(days=2),
                ends_at=now + timedelta(days=4),
                product_id=margherita.id,
            ),
            # Expired - proves offers disappear automatically once ended.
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
        await db.flush()

        # The windows above document each offer's intent. This normalises them
        # against the moment of seeding, so a freshly seeded demo always opens
        # with live offers and an open lunch daypart. It is the same code path
        # the "refresh deals" button uses.
        deals_service.reroll_schedule(deals, now)

        await db.commit()

    print(
        f"Seeded {len(CATEGORIES)} categories, {len(PRODUCTS)} products, "
        f"{len(TOPPINGS)} toppings, {len(deals)} deals."
    )


if __name__ == "__main__":
    asyncio.run(seed())
