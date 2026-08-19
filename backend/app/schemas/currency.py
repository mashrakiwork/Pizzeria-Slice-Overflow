"""Currency and exchange-rate payloads."""

from pydantic import BaseModel

from app.schemas.common import UtcDatetime


class RatesOut(BaseModel):
    """What one unit of the base currency buys, per supported currency."""

    #: The currency every stored price is denominated in.
    base: str
    #: Multipliers keyed by ISO 4217 code, including the base itself at 1.
    rates: dict[str, float]
    #: The codes the storefront should offer in its picker.
    supported: list[str]
    updated_at: UtcDatetime
    #: False when the upstream provider was unreachable and static rates are
    #: standing in. The UI uses this to mark converted prices as indicative.
    live: bool
