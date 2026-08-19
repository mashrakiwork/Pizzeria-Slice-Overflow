"""add Hebrew copy for categories, products, toppings and deals

Nullable throughout: an untranslated row falls back to its English text rather
than rendering blank, so the columns can be backfilled at leisure. See
app/core/i18n.py for why translations are columns rather than a side table.

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-08-18 17:45:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c3d4e5f6a7b8'
down_revision: str | None = 'b2c3d4e5f6a7'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('categories', schema=None) as batch_op:
        batch_op.add_column(sa.Column('name_he', sa.String(length=50), nullable=True))

    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.add_column(sa.Column('name_he', sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column('description_he', sa.Text(), nullable=True))

    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.add_column(sa.Column('name_he', sa.String(length=60), nullable=True))

    with op.batch_alter_table('deals', schema=None) as batch_op:
        batch_op.add_column(sa.Column('title_he', sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column('description_he', sa.Text(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table('deals', schema=None) as batch_op:
        batch_op.drop_column('description_he')
        batch_op.drop_column('title_he')

    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.drop_column('name_he')

    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.drop_column('description_he')
        batch_op.drop_column('name_he')

    with op.batch_alter_table('categories', schema=None) as batch_op:
        batch_op.drop_column('name_he')
