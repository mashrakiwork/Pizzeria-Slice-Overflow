"""mark which products are the kitchen's own recipes

The home page's "signature pizzas" row was showing Build Your Own, which is a
pizza but is the opposite of a signature: it is the blank base you pick when
none of the recipes suits. Which items are editorial picks is a property of the
row, not something the frontend should infer from a slug.

Existing rows are backfilled as every pizza except the build-your-own base,
which is exactly what the seed sets.

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-08-19 10:30:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'f6a7b8c9d0e1'
down_revision: str | None = 'e5f6a7b8c9d0'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('is_signature', sa.Boolean(), nullable=False, server_default=sa.false())
        )

    # Every pizza is a signature except the blank base.
    op.execute(
        """
        UPDATE products
           SET is_signature = 1
         WHERE slug <> 'build-your-own'
           AND category_id IN (SELECT id FROM categories WHERE slug = 'pizzas')
        """
    )


def downgrade() -> None:
    with op.batch_alter_table('products', schema=None) as batch_op:
        batch_op.drop_column('is_signature')
