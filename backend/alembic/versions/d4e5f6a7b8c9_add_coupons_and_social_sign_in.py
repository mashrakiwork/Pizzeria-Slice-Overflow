"""add coupons, coupon totals on orders, and social sign-in identities

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-08-18 18:40:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'd4e5f6a7b8c9'
down_revision: str | None = 'c3d4e5f6a7b8'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        'coupons',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('code', sa.String(length=32), nullable=False),
        sa.Column('description', sa.String(length=200), nullable=False, server_default=''),
        sa.Column('description_he', sa.String(length=200), nullable=True),
        sa.Column(
            'kind', sa.Enum('percent', 'fixed', name='coupon_kind'), nullable=False
        ),
        sa.Column('value', sa.Numeric(8, 2), nullable=False),
        sa.Column('min_subtotal', sa.Numeric(8, 2), nullable=True),
        sa.Column('max_discount', sa.Numeric(8, 2), nullable=True),
        sa.Column('starts_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('ends_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('max_redemptions', sa.Integer(), nullable=True),
        sa.Column('redeemed_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('is_public', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_coupons_code'), 'coupons', ['code'], unique=True)

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.add_column(sa.Column('coupon_code', sa.String(length=32), nullable=True))
        batch_op.add_column(
            sa.Column(
                'coupon_discount', sa.Numeric(8, 2), nullable=False, server_default='0'
            )
        )

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('oauth_provider', sa.String(length=20), nullable=True))
        batch_op.add_column(sa.Column('oauth_subject', sa.String(length=255), nullable=True))
        batch_op.create_index(op.f('ix_users_oauth_provider'), ['oauth_provider'])
        batch_op.create_index(op.f('ix_users_oauth_subject'), ['oauth_subject'])


def downgrade() -> None:
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_index(op.f('ix_users_oauth_subject'))
        batch_op.drop_index(op.f('ix_users_oauth_provider'))
        batch_op.drop_column('oauth_subject')
        batch_op.drop_column('oauth_provider')

    with op.batch_alter_table('orders', schema=None) as batch_op:
        batch_op.drop_column('coupon_discount')
        batch_op.drop_column('coupon_code')

    op.drop_index(op.f('ix_coupons_code'), table_name='coupons')
    op.drop_table('coupons')
    sa.Enum(name='coupon_kind').drop(op.get_bind(), checkfirst=True)
