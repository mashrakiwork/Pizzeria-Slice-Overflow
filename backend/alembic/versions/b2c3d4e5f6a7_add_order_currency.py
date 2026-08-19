"""record the currency, rate and charged amount on every order

Existing rows predate multi-currency, so they are backfilled as base-currency
orders charged at par: currency USD, rate 1, charged amount equal to the total.

Revision ID: b2c3d4e5f6a7
Revises: a7b8c9d0e1f2
Create Date: 2026-08-18 17:20:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'b2c3d4e5f6a7'
down_revision: str | None = 'a7b8c9d0e1f2'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('currency', sa.String(length=3), nullable=False, server_default='USD')
        )
        batch_op.add_column(
            sa.Column('fx_rate', sa.Numeric(12, 6), nullable=False, server_default='1')
        )
        batch_op.add_column(
            sa.Column('total_charged', sa.Numeric(10, 2), nullable=False, server_default='0')
        )

    # Every pre-existing order was priced and taken in the base currency.
    op.execute('UPDATE orders SET total_charged = total')

    with op.batch_alter_table('order_items', schema=None) as batch_op:
        batch_op.add_column(sa.Column('deal_percent', sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('order_items', schema=None) as batch_op:
        batch_op.drop_column('deal_percent')

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.drop_column('total_charged')
        batch_op.drop_column('fx_rate')
        batch_op.drop_column('currency')
