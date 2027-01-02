"""Add configurable gym admission fees and per-payment fee snapshots.

Revision ID: 20270102_04
Revises: 20261229_03
Create Date: 2027-01-02
"""
from alembic import op
import sqlalchemy as sa


revision = "20270102_04"
down_revision = "20261229_03"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "gym_settings",
        sa.Column(
            "admission_fee_paise",
            sa.BigInteger(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.create_check_constraint(
        "admission_fee_paise_nonnegative",
        "gym_settings",
        "admission_fee_paise >= 0",
    )

    op.add_column(
        "payments",
        sa.Column(
            "admission_fee_paise",
            sa.BigInteger(),
            nullable=False,
            server_default=sa.text("0"),
        ),
    )
    op.create_check_constraint(
        "admission_fee_paise_nonnegative",
        "payments",
        "admission_fee_paise >= 0",
    )
    op.create_check_constraint(
        "payment_amount_covers_admission_fee",
        "payments",
        "amount_paise >= admission_fee_paise",
    )


def downgrade() -> None:
    op.drop_constraint("payment_amount_covers_admission_fee", "payments", type_="check")
    op.drop_constraint("admission_fee_paise_nonnegative", "payments", type_="check")
    op.drop_column("payments", "admission_fee_paise")
    op.drop_constraint("admission_fee_paise_nonnegative", "gym_settings", type_="check")
    op.drop_column("gym_settings", "admission_fee_paise")
