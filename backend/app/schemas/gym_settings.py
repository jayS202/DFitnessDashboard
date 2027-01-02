import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


_EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
_MAX_SAFE_PAISE = 9_007_199_254_740_991


class GymSettingsUpdate(BaseModel):
    """Editable fields for the single gym_settings row."""

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=120)
    address: str | None = Field(default=None, max_length=1000)
    phone: str | None = Field(default=None, max_length=40)
    email: str | None = Field(default=None, max_length=254)
    reminder_days_before: int | None = Field(default=None, ge=0, le=30)
    admission_fee_paise: int | None = Field(default=None, ge=0, le=_MAX_SAFE_PAISE)

    @field_validator("admission_fee_paise")
    @classmethod
    def reject_null_admission_fee(cls, value: int | None) -> int:
        if value is None:
            raise ValueError("Admission fee cannot be null; use zero when no fee applies")
        return value

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Gym name cannot be empty")
        return value.strip() if value is not None else None

    @field_validator("address", "phone", "email")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None

    @model_validator(mode="after")
    def validate_email(self) -> "GymSettingsUpdate":
        if self.email and not _EMAIL_PATTERN.fullmatch(self.email):
            raise ValueError("Enter a valid email address or leave the field empty")
        if not self.model_fields_set:
            raise ValueError("Provide at least one setting to update")
        return self


class GymSettingsRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    address: str | None
    phone: str | None
    email: str | None
    timezone: str
    currency: str
    reminder_days_before: int
    admission_fee_paise: int
    updated_at: datetime
