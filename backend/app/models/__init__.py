"""ORM models. Importing this package registers every model on Base.metadata,
which Alembic autogenerate and create_all rely on.
"""

from app.models.category import Category
from app.models.coupon import Coupon, CouponKind
from app.models.deal import Deal
from app.models.order import Order, OrderItem, OrderStatus, PaymentStatus
from app.models.otp import PhoneOtp
from app.models.product import Product
from app.models.topping import Topping, ToppingKind
from app.models.user import User

__all__ = [
    "Category",
    "Coupon",
    "CouponKind",
    "Deal",
    "Order",
    "OrderItem",
    "OrderStatus",
    "PaymentStatus",
    "PhoneOtp",
    "Product",
    "Topping",
    "ToppingKind",
    "User",
]
