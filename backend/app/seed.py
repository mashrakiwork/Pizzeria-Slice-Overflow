"""Populate the database with a starter menu.

Run with:  python -m app.seed
Re-running clears the existing menu and reinserts it (safe for dev).

All product/deal imagery is curated, license-clear food photography from
Unsplash (free for commercial use, no attribution required). Every photo ID
below was visually verified to match the item it represents. See CREDITS.md.
"""

import asyncio
import sys
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import delete, func, select

from app.core.database import AsyncSessionLocal
from app.models.category import Category
from app.models.coupon import Coupon, CouponKind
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
    # The board version, not the transparent render. pizza-base.png keeps its
    # alpha because the builder composites toppings onto it, so the menu gets
    # its own opaque image with the pizza sitting on a wooden surface, the way
    # every photographed item on the menu does. Built by
    # tools/make_pizza_base.py.
    "build-your-own": "/assets/build-your-own.webp",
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

# (name, slug, kind, price, is_vegan, is_gluten_free)
#
# The slug is the topping's language-independent identity. The builder picks
# each topping's artwork from it, so the sprite stays correct whatever language
# the name is displayed in.
TOPPINGS = [
    ("Extra Mozzarella", "extra-mozzarella", ToppingKind.cheese, "2.00", False, True),
    ("Parmesan", "parmesan", ToppingKind.cheese, "2.00", False, True),
    ("Feta", "feta", ToppingKind.cheese, "2.25", False, True),
    ("Gorgonzola", "gorgonzola", ToppingKind.cheese, "2.25", False, True),
    ("Pepperoni", "pepperoni", ToppingKind.meat, "2.75", False, True),
    ("Ham", "ham", ToppingKind.meat, "2.50", False, True),
    ("Bacon", "bacon", ToppingKind.meat, "2.75", False, True),
    ("Grilled Chicken", "grilled-chicken", ToppingKind.meat, "3.00", False, True),
    ("Salami", "salami", ToppingKind.meat, "2.75", False, True),
    ("Mushrooms", "mushrooms", ToppingKind.veggie, "1.75", True, True),
    ("Onions", "onions", ToppingKind.veggie, "1.25", True, True),
    ("Bell Peppers", "bell-peppers", ToppingKind.veggie, "1.50", True, True),
    ("Black Olives", "black-olives", ToppingKind.veggie, "1.50", True, True),
    ("Cherry Tomatoes", "cherry-tomatoes", ToppingKind.veggie, "1.50", True, True),
    ("Jalapeños", "jalapenos", ToppingKind.veggie, "1.25", True, True),
    ("Sweet Corn", "sweet-corn", ToppingKind.veggie, "1.25", True, True),
    ("Fresh Basil", "fresh-basil", ToppingKind.veggie, "1.25", True, True),
    ("BBQ Sauce", "bbq-sauce", ToppingKind.sauce, "1.00", True, True),
    ("Garlic Sauce", "garlic-sauce", ToppingKind.sauce, "1.00", False, True),  # creamy, dairy
]

# The kitchen's own recipes, shown in the home page's signature carousel.
#
# Build Your Own is deliberately absent. It is a pizza, but it is the blank
# base you reach for when none of these is what you want, so presenting it as
# a signature is a category error. It still appears on the menu, where it
# belongs.
SIGNATURE_SLUGS = {
    "margherita",
    "pepperoni",
    "quattro-formaggi",
    "veggie-supreme",
    "bbq-chicken",
    "ham-and-tomato",
    "meat-lovers",
    "spicy-diavola",
    "truffle-mushroom",
    "vegan-garden",
    "vegan-bbq",
    "marinara",
}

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


# --- Hebrew menu copy ------------------------------------------------------
# Kept as its own table, keyed by slug, rather than widening every tuple above.
# The English list stays readable, and a missing translation is a missing key
# rather than a blank slot in a nine-field tuple. Anything absent here falls
# back to the English at read time (see app/core/i18n.py).

CATEGORIES_HE = {
    "pizzas": "פיצות",
    "drinks": "משקאות",
    "desserts": "קינוחים",
    "sides": "מנות צד",
}

# slug -> (name, description)
PRODUCTS_HE = {
    "build-your-own": (
        "בנו את שלכם",
        "בצק נמתח ביד עם עגבניות סן מרצאנו ומוצרלה. כל השאר תלוי בכם.",
    ),
    "margherita": ("מרגריטה", "עגבניות סן מרצאנו, מוצרלה טרייה, בזיליקום ושמן זית."),
    "pepperoni": ("פפרוני", "עמוסה בפפרוני פריך על מצע מוצרלה."),
    "quattro-formaggi": ("קוואטרו פורמאג׳י", "מוצרלה, גורגונזולה, פרמזן ופטה."),
    "veggie-supreme": ("ירקות עשירה", "פלפלים, פטריות, בצל, זיתים ותירס מתוק."),
    "bbq-chicken": ("עוף ברביקיו", "עוף בגריל, בצל סגול ורוטב ברביקיו."),
    "ham-and-tomato": (
        "בשר מעושן ועגבניות",
        "בשר מעושן, עגבניות שרי ומוצרלה. פשוט, כמו שצריך.",
    ),
    "meat-lovers": ("חובבי הבשר", "פפרוני, סלמי, בייקון ובשר מעושן. חלבון רציני."),
    "spicy-diavola": ("דיאבולה חריפה", "סלמי חריף וחלפיניו עם בעיטה של צ׳ילי."),
    "truffle-mushroom": ("פטריות וכמהין", "פטריות צלויות ומוצרלה, בתוספת שמן כמהין."),
    "vegan-garden": (
        "גן טבעוני",
        "פלפלים, פטריות, עגבניות שרי ובזיליקום טרי. כולה צמחית.",
    ),
    "vegan-bbq": ("ברביקיו טבעוני", "רוטב ברביקיו מעושן, בצל מתוק ופלפלים. כולה צמחית."),
    "marinara": (
        "מרינרה",
        "בלי גבינה, רק עגבניות סן מרצאנו, אורגנו, בזיליקום טרי וזיתים שחורים. טבעונית לגמרי.",
    ),
    "coca-cola": ("קוקה קולה", "פחית 330 מ״ל, מצוננת."),
    "sprite": ("ספרייט", "פחית 330 מ״ל, מצוננת."),
    "fresh-lemonade": ("לימונדה טרייה", "מהבית, מתוקה בעדינות."),
    "sparkling-water": ("מים מוגזים", "בקבוק 500 מ״ל."),
    "orange-juice": ("מיץ תפוזים", "סחוט טרי, 330 מ״ל."),
    "iced-tea": ("אייס טי", "חליטה קרה, ממותק קלות, 400 מ״ל."),
    "root-beer": ("רוט ביר קראפט", "מנה קטנה, מוגז במיוחד."),
    "san-pellegrino": ("סן פלגרינו", "מים מינרליים מוגזים, 500 מ״ל."),
    "tiramisu": ("טירמיסו", "ביסקוויטים ספוגים באספרסו, מסקרפונה וקקאו."),
    "chocolate-lava-cake": ("עוגת שוקולד חמה", "לב נוזלי חם ואבקת וניל."),
    "cheesecake": ("עוגת גבינה ניו יורקית", "קלאסיקה קרמית עם רוטב פירות יער."),
    "cannoli": ("קנולי סיציליאני", "גלילים פריכים במילוי ריקוטה מתוקה ושבבי שוקולד."),
    "raspberry-sorbet": ("סורבה פטל", "רענן, מרענן ובלי חלב."),
    "garlic-bread": ("לחם שום", "אפוי בתנור עצים, חמאת שום ועשבי תיבול."),
    "mozzarella-sticks": ("מקלות מוצרלה", "שישה מקלות עם רוטב מרינרה."),
    "caesar-salad": ("סלט קיסר", "חסה רומאית, פרמזן, קרוטונים ורוטב קיסר."),
    "chicken-wings": ("כנפי עוף", "שמונה כנפיים, בבאפלו או בברביקיו."),
    "bruschetta": ("ברוסקטה", "לחם קלוי, עגבניות במרינדה, בזיליקום ושום."),
    "garden-salad": ("סלט ירקות", "עלים ירוקים, מלפפון, עגבנייה וויניגרט קל."),
}

# English topping name -> Hebrew
TOPPINGS_HE = {
    "Extra Mozzarella": "מוצרלה נוספת",
    "Parmesan": "פרמזן",
    "Feta": "פטה",
    "Gorgonzola": "גורגונזולה",
    "Pepperoni": "פפרוני",
    "Ham": "בשר מעושן",
    "Bacon": "בייקון",
    "Grilled Chicken": "עוף בגריל",
    "Salami": "סלמי",
    "Mushrooms": "פטריות",
    "Onions": "בצל",
    "Bell Peppers": "פלפלים",
    "Black Olives": "זיתים שחורים",
    "Cherry Tomatoes": "עגבניות שרי",
    "Jalapeños": "חלפיניו",
    "Sweet Corn": "תירס מתוק",
    "Fresh Basil": "בזיליקום טרי",
    "BBQ Sauce": "רוטב ברביקיו",
    "Garlic Sauce": "רוטב שום",
}

# English deal title -> (title, description). No amounts in the copy: the
# condition chips render the minimum in whatever currency the reader chose.
DEALS_HE = {
    "Happy Hour": (
        "שעה שמחה",
        "15% הנחה על כל הפיצות כל עוד החלון פתוח. הקדימו את עומס הערב.",
    ),
    "Family Night": (
        "ערב משפחתי",
        "20% הנחה על הפיצות כשהסל גדול מספיק. בנוי לארבעה, שורד בשניים.",
    ),
    "Chef's Pick: BBQ Chicken": (
        "בחירת השף: עוף ברביקיו",
        "הבחירה של השבוע ב-20% הנחה. בשבוע הבא היא ממשיכה הלאה.",
    ),
    "Plant-Powered Week": ("שבוע צמחי", "20% הנחה על הגן הטבעוני. צמחי וגאה."),
    "Sweet Finish": ("סיום מתוק", "25% הנחה על הקינוחים בהזמנה גדולה מספיק. שמרו מקום."),
    "Pizza Pair": ("זוג פיצות", "כל שתי פיצות, 10% הנחה על שתיהן. בלי קוד ובלי חלון זמן."),
    "Party of Three": (
        "שלישייה",
        "שלוש פיצות ומעלה, 15% הנחה. להאכיל חבורה צריך לעלות פחות.",
    ),
    "Weekend Margherita Madness": (
        "שיגעון מרגריטה בסופ״ש",
        "25% הנחה על המרגריטה הקלאסית. מתחיל בקרוב!",
    ),
    "Launch Week Giveaway": ("מתנת שבוע הפתיחה", "15% הנחה על הכול לרגל הפתיחה."),
}


async def seed(if_empty: bool = False) -> None:
    now = datetime.now(UTC)
    async with AsyncSessionLocal() as db:
        if if_empty and await db.scalar(select(func.count()).select_from(Category)):
            # setup.bat calls this on every run. An existing menu is left
            # alone: orders reference its products, so re-seeding a database
            # already in use would strand them.
            print("Menu is already seeded, leaving it as it is.")
            return

        # Clear existing data (order matters due to foreign keys). SQLite doesn't
        # enforce ON DELETE CASCADE by default, so clear the association table
        # explicitly to keep re-seeding idempotent.
        await db.execute(delete(product_default_toppings))
        await db.execute(delete(Coupon))
        await db.execute(delete(Deal))
        await db.execute(delete(Product))
        await db.execute(delete(Topping))
        await db.execute(delete(Category))
        await db.flush()

        categories: dict[str, Category] = {}
        for data in CATEGORIES:
            cat = Category(**data, name_he=CATEGORIES_HE.get(data["slug"]))
            db.add(cat)
            categories[cat.slug] = cat
        await db.flush()  # assign category IDs

        products: dict[str, Product] = {}
        for cat_slug, name, slug, desc, price, customizable, vegan, gluten_free in PRODUCTS:
            name_he, desc_he = PRODUCTS_HE.get(slug, (None, None))
            product = Product(
                category_id=categories[cat_slug].id,
                name=name,
                slug=slug,
                description=desc,
                name_he=name_he,
                description_he=desc_he,
                base_price=Decimal(price),
                image_url=img(slug),
                is_available=True,
                is_customizable=customizable,
                is_vegan=vegan,
                is_gluten_free=gluten_free,
                is_signature=slug in SIGNATURE_SLUGS,
            )
            db.add(product)
            products[slug] = product

        toppings: dict[str, Topping] = {}
        for name, slug, kind, price, vegan, gluten_free in TOPPINGS:
            # Toppings are rendered as graphics in the pizza builder, not photos,
            # so no image URL is stored.
            topping = Topping(
                name=name,
                name_he=TOPPINGS_HE.get(name),
                slug=slug,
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
                    "20% off the pizzas once the basket is big enough. Built "
                    "for four, survivable by two."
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
                description="25% off dessert on a large enough order. Save room.",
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
        # Hebrew copy is attached by title rather than written into each Deal(),
        # so the offers above stay readable as a list of intents.
        for deal in deals:
            title_he, description_he = DEALS_HE.get(deal.title, (None, None))
            deal.title_he = title_he
            deal.description_he = description_he

        # Two published coupon codes, so the coupon field is testable without
        # anyone having to invent a code. One percentage and one fixed amount,
        # because they exercise different arithmetic: the percentage is capped
        # so a large basket cannot turn it into an unbounded discount, and the
        # fixed amount is floored at the remaining balance so it can never pay
        # for the delivery fee.
        coupons = [
            Coupon(
                code="SLICE10",
                description="Ten percent off your order.",
                description_he="עשרה אחוזי הנחה על ההזמנה.",
                kind=CouponKind.percent,
                value=Decimal("10"),
                max_discount=Decimal("6.00"),
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=365),
                is_public=True,
            ),
            Coupon(
                code="FIVEOFF",
                description="A fixed amount off a larger order.",
                description_he="הנחה קבועה בהזמנה גדולה.",
                kind=CouponKind.fixed,
                value=Decimal("5.00"),
                min_subtotal=Decimal("30.00"),
                starts_at=now - timedelta(days=1),
                ends_at=now + timedelta(days=365),
                is_public=True,
            ),
        ]
        db.add_all(coupons)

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
        f"{len(TOPPINGS)} toppings, {len(deals)} deals, {len(coupons)} coupons."
    )


if __name__ == "__main__":
    # --if-empty seeds only a database that has no menu yet, which is what
    # makes setup.bat safe to run a second time.
    asyncio.run(seed(if_empty="--if-empty" in sys.argv))
