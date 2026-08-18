"""Shared schema primitives."""

from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator


def _ensure_utc(value: datetime) -> datetime:
    """Stamp UTC onto a naive datetime.

    SQLite has no timezone type and hands back naive values even for
    DateTime(timezone=True) columns, while PostgreSQL returns aware ones.
    Serializing a naive value drops the offset from the JSON, and every browser
    then parses it as *local* time - so a delivery due in 30 minutes can read
    hours out, on one database and not the other. Everything we store is UTC,
    so the fix is simply to say so.
    """
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


#: A datetime that always serializes with an explicit UTC offset.
UtcDatetime = Annotated[datetime, AfterValidator(_ensure_utc)]
