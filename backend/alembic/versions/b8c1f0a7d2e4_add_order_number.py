"""add random public order number

Revision ID: b8c1f0a7d2e4
Revises: 3412734f064e
Create Date: 2026-07-18 10:00:00.000000
"""
import secrets
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b8c1f0a7d2e4'
down_revision: str | None = '3412734f064e'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _gen() -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(8))


def upgrade() -> None:
    # Add nullable first so existing rows survive, backfill, then enforce NOT NULL
    # + a unique index. batch mode keeps this working on SQLite.
    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.add_column(sa.Column('number', sa.String(length=16), nullable=True))

    conn = op.get_bind()
    rows = conn.execute(sa.text("SELECT id FROM orders WHERE number IS NULL")).fetchall()
    existing = {r[0] for r in conn.execute(sa.text("SELECT number FROM orders WHERE number IS NOT NULL"))}
    for (order_id,) in rows:
        number = _gen()
        while number in existing:
            number = _gen()
        existing.add(number)
        conn.execute(
            sa.text("UPDATE orders SET number = :n WHERE id = :id"),
            {"n": number, "id": order_id},
        )

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.alter_column('number', existing_type=sa.String(length=16), nullable=False)
        batch_op.create_index(batch_op.f('ix_orders_number'), ['number'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_orders_number'))
        batch_op.drop_column('number')
