"""add dietary flags, deal categories, gluten-free crust and order discounts

Revision ID: c9d2e3f4a5b6
Revises: b8c1f0a7d2e4
Create Date: 2026-07-18 11:00:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c9d2e3f4a5b6'
down_revision: str | None = 'b8c1f0a7d2e4'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('is_vegan', sa.Boolean(), nullable=False, server_default=sa.text('0'))
        )
        batch_op.add_column(
            sa.Column('is_gluten_free', sa.Boolean(), nullable=False, server_default=sa.text('0'))
        )

    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('is_vegan', sa.Boolean(), nullable=False, server_default=sa.text('0'))
        )
        batch_op.add_column(
            sa.Column('is_gluten_free', sa.Boolean(), nullable=False, server_default=sa.text('1'))
        )

    with op.batch_alter_table('deals', schema=None) as batch_op:
        batch_op.add_column(sa.Column('category_id', sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            'fk_deals_category_id', 'categories', ['category_id'], ['id'], ondelete='SET NULL'
        )

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'discount',
                sa.Numeric(precision=8, scale=2),
                nullable=False,
                server_default=sa.text('0'),
            )
        )

    with op.batch_alter_table('order_items', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('gluten_free', sa.Boolean(), nullable=False, server_default=sa.text('0'))
        )
        batch_op.add_column(
            sa.Column(
                'discount',
                sa.Numeric(precision=8, scale=2),
                nullable=False,
                server_default=sa.text('0'),
            )
        )
        batch_op.add_column(sa.Column('deal_label', sa.String(length=120), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('order_items', schema=None) as batch_op:
        batch_op.drop_column('deal_label')
        batch_op.drop_column('discount')
        batch_op.drop_column('gluten_free')

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.drop_column('discount')

    with op.batch_alter_table('deals', schema=None) as batch_op:
        batch_op.drop_constraint('fk_deals_category_id', type_='foreignkey')
        batch_op.drop_column('category_id')

    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.drop_column('is_gluten_free')
        batch_op.drop_column('is_vegan')

    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.drop_column('is_gluten_free')
        batch_op.drop_column('is_vegan')
