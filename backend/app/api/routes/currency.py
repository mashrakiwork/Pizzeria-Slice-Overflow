"""Currency endpoint. Rates are fetched upstream and cached, see services/fx.py."""

from fastapi import APIRouter

from app.schemas.currency import RatesOut
from app.services import fx

router = APIRouter(prefix="/currency", tags=["currency"])


@router.get("/rates", response_model=RatesOut)
async def get_rates() -> RatesOut:
    """The exchange rates the storefront should price with.

    The client converts for display and sends its chosen currency at checkout,
    where the server prices again from its own rates. The number quoted on a
    card is therefore advisory and the charge is authoritative, which is the
    only arrangement that survives a rate moving between browsing and paying.
    """
    rates = await fx.get_rates()
    return RatesOut(
        base=rates.base,
        rates={code: float(value) for code, value in rates.rates.items()},
        supported=list(fx.SUPPORTED),
        updated_at=rates.fetched_at,
        live=rates.live,
    )
