"""Delete every customer's data: accounts, orders, and login codes.

Only user-generated rows are removed. The menu (products, categories, toppings,
deals, coupons) is left untouched, so the storefront still works afterwards and
seeding is not needed again. Useful for resetting a demo deployment or clearing
test accounts before sharing the project.

Run with:  python -m app.purge
On Windows, purge-data.bat wraps this with a confirmation prompt.
"""

import asyncio

from sqlalchemy import delete, func, select

from app.core.database import AsyncSessionLocal
from app.models.order import Order, OrderItem
from app.models.otp import PhoneOtp
from app.models.user import User


async def purge() -> None:
    async with AsyncSessionLocal() as db:
        users = (await db.execute(select(func.count()).select_from(User))).scalar_one()
        orders = (await db.execute(select(func.count()).select_from(Order))).scalar_one()

        # Children before parents. SQLite does not enforce ON DELETE CASCADE by
        # default, so order lines and login codes are removed explicitly rather
        # than relying on the foreign key to sweep them.
        await db.execute(delete(OrderItem))
        await db.execute(delete(Order))
        await db.execute(delete(PhoneOtp))
        await db.execute(delete(User))
        await db.commit()

    print(f"Deleted {users} user(s), {orders} order(s), and all login codes.")


if __name__ == "__main__":
    asyncio.run(purge())
