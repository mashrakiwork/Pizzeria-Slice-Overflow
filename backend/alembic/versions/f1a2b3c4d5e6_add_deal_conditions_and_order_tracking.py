"""add deal unlock conditions and order fulfilment tracking

Revision ID: f1a2b3c4d5e6
Revises: c9d2e3f4a5b6
Create Date: 2026-08-18 09:00:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'f1a2b3c4d5e6'
down_revision: str | None = 'c9d2e3f4a5b6'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('deals', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('min_subtotal', sa.Numeric(precision=8, scale=2), nullable=True)
        )
        batch_op.add_column(sa.Column('daypart_start_hour', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('daypart_end_hour', sa.Integer(), nullable=True))

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('confirmed_at', sa.DateTime(timezone=True), nullable=True)
        )
        for column in ('accept_seconds', 'prep_seconds', 'delivery_seconds', 'promised_seconds'):
            batch_op.add_column(
                sa.Column(column, sa.Integer(), nullable=False, server_default=sa.text('0'))
            )

    with op.batch_alter_table('order_items', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('image_url', sa.String(length=500), nullable=False, server_default='')
        )


def downgrade() -> None:
    with op.batch_alter_table('order_items', schema=None) as batch_op:
        batch_op.drop_column('image_url')

    with op.batch_alter_table('orders', schema=None) as batch_op:
        for column in ('promised_seconds', 'delivery_seconds', 'prep_seconds', 'accept_seconds'):
            batch_op.drop_column(column)
        batch_op.drop_column('confirmed_at')

    with op.batch_alter_table('deals', schema=None) as batch_op:
        batch_op.drop_column('daypart_end_hour')
        batch_op.drop_column('daypart_start_hour')
        batch_op.drop_column('min_subtotal')
