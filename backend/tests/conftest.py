"""Shared test fixtures.

Each test gets an isolated in-memory SQLite database (StaticPool keeps a single
connection alive so the schema and data persist across sessions within a test).
The get_db dependency is overridden to use that database, and a small menu is
seeded so the API has something to return.
"""

from decimal import Decimal

import httpx
import pytest_asyncio
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401  (register models on Base.metadata)
from app.core.database import Base, get_db
from app.main import app
from app.models.category import Category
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
        db.add_all(
            [
                Product(
                    category_id=pizzas.id, name="Margherita", slug="margherita",
                    description="Tomato, mozzarella, basil.", base_price=Decimal("9.90"),
                    is_customizable=True,
                ),
                Product(
                    category_id=pizzas.id, name="Pepperoni", slug="pepperoni",
                    description="Pepperoni and mozzarella.", base_price=Decimal("11.90"),
                    is_customizable=True,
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
        db.add(Topping(name="Mushrooms", kind=ToppingKind.veggie, price=Decimal("1.00")))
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
