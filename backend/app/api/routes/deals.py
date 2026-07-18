"""Deals endpoints. Active status and countdowns are computed at request time."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.deal import Deal
from app.schemas.deal import DealOut, DealProduct
from app.services import deals as deals_service

router = APIRouter(prefix="/deals", tags=["deals"])


def _serialize(deal: Deal, now: datetime) -> DealOut:
    product = None
    if deal.product is not None:
        product = DealProduct(
            slug=deal.product.slug,
            name=deal.product.name,
            base_price=float(deal.product.base_price),
            discounted_price=float(
                deals_service.discounted_price(deal.product.base_price, deal.discount_percent)
            ),
        )
    return DealOut(
        id=deal.id,
        title=deal.title,
        description=deal.description,
        image_url=deal.image_url,
        discount_percent=deal.discount_percent,
        starts_at=deal.starts_at,
        ends_at=deal.ends_at,
        is_featured=deal.is_featured,
        is_active=deals_service.is_active(deal, now),
        seconds_remaining=deals_service.seconds_remaining(deal, now),
        product=product,
        product_slug=deal.product.slug if deal.product is not None else None,
        category_id=deal.category_id,
    )


@router.get("", response_model=list[DealOut])
async def list_deals(
    db: AsyncSession = Depends(get_db),
    include_inactive: bool = Query(
        default=False, description="Include upcoming and expired deals"
    ),
):
    now = datetime.now(UTC)
    result = await db.execute(select(Deal).order_by(Deal.is_featured.desc(), Deal.ends_at))
    deals = result.scalars().all()

    serialized = [_serialize(d, now) for d in deals]
    if not include_inactive:
        serialized = [d for d in serialized if d.is_active]
    return serialized
