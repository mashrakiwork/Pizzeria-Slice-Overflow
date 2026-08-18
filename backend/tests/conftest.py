"""Shared test fixtures.

Each test gets an isolated in-memory SQLite database (StaticPool keeps a single
connection alive so the schema and data persist across sessions within a test).
The get_db dependency is overridden to use that database, and a small menu is
seeded so the API has something to return.
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

import httpx
import pytest_asyncio
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (register models on Base.metadata)
from app.core.database import Base, get_db
from app.main import app
from app.models.category import Category
from app.models.deal import Deal
from app.models.product import Product
from app.models.topping import Topping, ToppingKind


@pytest_asyncio.fixture
async def client():
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    TestSession = async_sessionmaker(engine, expire_on_commit=False)

    async with TestSession() as db:
        pizzas = Category(name="Pizzas", slug="pizzas", sort_order=1)
        drinks = Category(name="Drinks", slug="drinks", sort_order=2)
        db.add_all([pizzas, drinks])
        await db.flush()

        mushrooms = Topping(name="Mushrooms", kind=ToppingKind.veggie, price=Decimal("1.00"))
        onions = Topping(name="Onions", kind=ToppingKind.veggie, price=Decimal("0.80"))
        db.add_all(
            [
                mushrooms,
                onions,
                Product(
                    category_id=pizzas.id, name="Margherita", slug="margherita",
                    description="Tomato, mozzarella, basil.", base_price=Decimal("9.90"),
                    is_customizable=True, is_vegan=True, is_gluten_free=True,
                ),
                Product(
                    # Pepperoni ships with Mushrooms as a default topping.
                    category_id=pizzas.id, name="Pepperoni", slug="pepperoni",
                    description="Pepperoni and mozzarella.", base_price=Decimal("11.90"),
                    is_customizable=True, is_gluten_free=True, default_toppings=[mushrooms],
                ),
                Product(
                    category_id=drinks.id, name="Coca-Cola", slug="coca-cola",
                    description="330ml can.", base_price=Decimal("2.50"),
                ),
                Product(
                    category_id=drinks.id, name="Sold Out Soda", slug="sold-out-soda",
                    description="Unavailable.", base_price=Decimal("2.50"),
                    is_available=False,
                ),
            ]
        )
        await db.flush()

        margherita = await db.get(Product, 1)
        now = datetime.now(UTC)
        db.add_all(
            [
                Deal(
                    title="Active Deal", description="On now.", discount_percent=20,
                    starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=1),
                    is_featured=True, product_id=margherita.id,
                ),
                Deal(
                    # Gated behind a basket size: live, but only applies once
                    # the order clears $40.
                    title="Family Night", description="Spend more, save more.",
                    discount_percent=30,
                    starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=2),
                    category_id=pizzas.id, min_subtotal=Decimal("40.00"),
                ),
                Deal(
                    # A quantity bundle: needs two pizzas in the basket, at any
                    # price, which is a different gate from Family Night's.
                    title="Pizza Pair", description="Two pizzas, 10% off.",
                    discount_percent=10,
                    starts_at=now - timedelta(hours=1), ends_at=now + timedelta(hours=3),
                    category_id=pizzas.id, min_quantity=2,
                ),
                Deal(
                    title="Expired Deal", description="Over.", discount_percent=50,
                    starts_at=now - timedelta(days=2), ends_at=now - timedelta(days=1),
                ),
                Deal(
                    title="Upcoming Deal", description="Later.", discount_percent=30,
                    starts_at=now + timedelta(days=1), ends_at=now + timedelta(days=2),
                ),
            ]
        )
        await db.commit()

    async def override_get_db():
        async with TestSession() as db:
            yield db

    app.dependency_overrides[get_db] = override_get_db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c

    app.dependency_overrides.clear()
    await engine.dispose()
