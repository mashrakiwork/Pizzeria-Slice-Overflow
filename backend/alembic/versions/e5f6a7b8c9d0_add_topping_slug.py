"""give toppings a language-independent slug

The builder picks each topping's artwork from this. It used to key that lookup
on the display name, which broke the moment the menu was served in Hebrew:
every sprite lookup missed and the pizza rendered as identical blobs. Identity
and display text are now separate things.

Existing rows are backfilled from the English name, which is exactly how the
seed derives them, so a database seeded before this migration keeps working.

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-08-19 09:10:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c9d0'
down_revision: str | None = 'd4e5f6a7b8c9'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# name -> slug, matching app/seed.py.
_SLUGS = {
    "Extra Mozzarella": "extra-mozzarella",
    "Parmesan": "parmesan",
    "Feta": "feta",
    "Gorgonzola": "gorgonzola",
    "Pepperoni": "pepperoni",
    "Ham": "ham",
    "Bacon": "bacon",
    "Grilled Chicken": "grilled-chicken",
    "Salami": "salami",
    "Mushrooms": "mushrooms",
    "Onions": "onions",
    "Bell Peppers": "bell-peppers",
    "Black Olives": "black-olives",
    "Cherry Tomatoes": "cherry-tomatoes",
    "Jalapeños": "jalapenos",
    "Sweet Corn": "sweet-corn",
    "Fresh Basil": "fresh-basil",
    "BBQ Sauce": "bbq-sauce",
    "Garlic Sauce": "garlic-sauce",
}


def upgrade() -> None:
    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('slug', sa.String(length=60), nullable=False, server_default='')
        )

    toppings = sa.table('toppings', sa.column('name', sa.String), sa.column('slug', sa.String))
    for name, slug in _SLUGS.items():
        op.execute(toppings.update().where(toppings.c.name == name).values(slug=slug))

    # Anything not in the table above (a topping added by hand) falls back to a
    # lowercased, hyphenated name so the column is never left blank.
    op.execute(
        "UPDATE toppings SET slug = lower(replace(name, ' ', '-')) WHERE slug = '' OR slug IS NULL"
    )

    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.create_index(op.f('ix_toppings_slug'), ['slug'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('toppings', schema=None) as batch_op:
        batch_op.drop_index(op.f('ix_toppings_slug'))
        batch_op.drop_column('slug')
