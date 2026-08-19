"""Deals endpoints. Active status and countdowns are computed at request time.

Titles and descriptions come back in the caller's language. Unlock conditions
are sent as structured fields rather than sentences, so the client can phrase
them in its own language and its own currency.
"""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_language
from app.core.config import settings
from app.core.database import get_db
from app.core.i18n import translated
from app.models.deal import Deal
from app.schemas.deal import DealOut, DealProduct
from app.services import deals as deals_service

router = APIRouter(prefix="/deals", tags=["deals"])


def _serialize(deal: Deal, now: datetime, lang: str) -> DealOut:
    product = None
    if deal.product is not None:
        product = DealProduct(
            slug=deal.product.slug,
            name=translated(deal.product, "name", lang),
            base_price=float(deal.product.base_price),
            discounted_price=float(
                deals_service.discounted_price(deal.product.base_price, deal.discount_percent)
            ),
        )
    return DealOut(
        id=deal.id,
        title=translated(deal, "title", lang),
        description=translated(deal, "description", lang),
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
        min_subtotal=float(deal.min_subtotal) if deal.min_subtotal is not None else None,
        min_quantity=deal.min_quantity,
        daypart_start_hour=deal.daypart_start_hour,
        daypart_end_hour=deal.daypart_end_hour,
    )


async def _all_deals(db: AsyncSession) -> list[Deal]:
    result = await db.execute(select(Deal).order_by(Deal.is_featured.desc(), Deal.ends_at))
    return list(result.scalars().all())


@router.get("", response_model=list[DealOut])
async def list_deals(
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
    include_inactive: bool = Query(
        default=False, description="Include upcoming and expired deals"
    ),
):
    now = datetime.now(UTC)
    serialized = [_serialize(d, now, lang) for d in await _all_deals(db)]
    if not include_inactive:
        serialized = [d for d in serialized if d.is_active]
    return serialized


@router.post("/refresh", response_model=list[DealOut])
async def refresh_deals(
    db: AsyncSession = Depends(get_db),
    lang: str = Depends(get_language),
):
    """Reroll every deal's campaign window so the demo has live offers again.

    Deals expiring on their own is the whole point of the engine, which is also
    what leaves a long-running demo with an empty offers page. This shifts the
    existing rows' schedules - it never creates, edits or deletes an offer - and
    still leaves one upcoming and one just-expired so the page keeps showing
    that deals really do come and go.

    Public on purpose: it is the button a visitor clicks. Deployments that want
    a frozen catalogue set DEMO_ACTIONS_ENABLED=false.
    """
    if not settings.demo_actions_enabled:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Demo actions are disabled on this deployment"
        )

    now = datetime.now(UTC)
    deals = await _all_deals(db)
    deals_service.reroll_schedule(deals, now)
    await db.commit()

    return [
        _serialize(d, now, lang)
        for d in sorted(deals, key=lambda d: (not d.is_featured, d.ends_at))
    ]
