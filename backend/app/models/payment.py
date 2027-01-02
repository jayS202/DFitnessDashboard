from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import BigInteger, CHAR, CheckConstraint, DateTime, ForeignKey, Index, Text, Uuid, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import PaymentMethod, PaymentStatus, pg_enum


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("amount_paise > 0", name="amount_positive"),
        CheckConstraint("admission_fee_paise >= 0", name="admission_fee_paise_nonnegative"),
        CheckConstraint("amount_paise >= admission_fee_paise", name="payment_amount_covers_admission_fee"),
        CheckConstraint("(status = 'succeeded') = (paid_at IS NOT NULL)", name="paid_at_matches_status"),
        CheckConstraint("method = 'online_link' OR status IN ('succeeded', 'cancelled')", name="offline_payment_status"),
        Index("payments_one_success_key", "membership_id", unique=True, postgresql_where=text("status = 'succeeded'")),
        Index("payments_one_pending_key", "membership_id", unique=True, postgresql_where=text("status = 'pending'")),
        Index("payments_provider_link_key", "provider", "provider_link_id", unique=True),
        Index("payments_provider_payment_key", "provider", "provider_payment_id", unique=True),
        Index("payments_membership_idx", "membership_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    membership_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("memberships.id"), nullable=False)
    # Amount values are integer paise, matching the applied initial migration.
    amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    # Stored separately for an auditable amount breakdown; amount_paise is the total charged.
    admission_fee_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default=text("0"))
    currency: Mapped[str] = mapped_column(CHAR(3), nullable=False, server_default=text("'INR'"))
    method: Mapped[PaymentMethod] = mapped_column(pg_enum(PaymentMethod, "payment_method"), nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(pg_enum(PaymentStatus, "payment_status"), nullable=False)
    provider: Mapped[str | None] = mapped_column(Text)
    provider_link_id: Mapped[str | None] = mapped_column(Text)
    provider_payment_id: Mapped[str | None] = mapped_column(Text)
    payment_link_url: Mapped[str | None] = mapped_column(Text)
    link_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    failure_reason: Mapped[str | None] = mapped_column(Text)
    reference: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    recorded_by: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("owners.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class PaymentEvent(Base):
    __tablename__ = "payment_events"
    __table_args__ = (
        Index("payment_events_provider_event_key", "provider", "provider_event_id", unique=True),
        Index("payment_events_payment_idx", "payment_id"),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    provider: Mapped[str] = mapped_column(Text, nullable=False)
    provider_event_id: Mapped[str] = mapped_column(Text, nullable=False)
    event_type: Mapped[str] = mapped_column(Text, nullable=False)
    payment_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("payments.id"))
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    signature_verified: Mapped[bool] = mapped_column(nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    processing_error: Mapped[str | None] = mapped_column(Text)
