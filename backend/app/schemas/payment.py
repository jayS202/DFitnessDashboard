from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import PaymentMethod, PaymentStatus


class PaymentCreate(BaseModel):
    """Create a payment using the amount locked on its membership."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    membership_id: UUID
    method: PaymentMethod
    charge_admission_fee: bool = False
    reference: str | None = Field(default=None, max_length=120)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("reference", "notes", mode="before")
    @classmethod
    def normalize_optional_text(cls, value):
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class PaymentCancelRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    reason: str | None = Field(default=None, max_length=500)

    @field_validator("reason", mode="before")
    @classmethod
    def normalize_reason(cls, value):
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    membership_id: UUID
    amount_paise: int
    admission_fee_paise: int
    currency: str
    method: PaymentMethod
    status: PaymentStatus
    provider: str | None
    provider_link_id: str | None
    provider_payment_id: str | None
    payment_link_url: str | None
    link_expires_at: datetime | None
    paid_at: datetime | None
    failure_reason: str | None
    reference: str | None
    notes: str | None
    recorded_by: UUID | None
    created_at: datetime
    updated_at: datetime


class PaymentListResponse(BaseModel):
    items: list[PaymentRead]
    total: int
    page: int
    page_size: int
    pages: int
