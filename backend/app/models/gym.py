from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, CHAR, CheckConstraint, DateTime, SmallInteger, Text, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class GymSetting(Base):
    __tablename__ = "gym_settings"
    __table_args__ = (
        CheckConstraint("id = 1", name="gym_settings_single_row"),
        CheckConstraint(
            "reminder_days_before BETWEEN 0 AND 30",
            name="reminder_days_before_range",
        ),
        CheckConstraint("admission_fee_paise >= 0", name="admission_fee_paise_nonnegative"),
    )

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True, server_default=text("1"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    address: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    timezone: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("'Asia/Kolkata'"))
    currency: Mapped[str] = mapped_column(CHAR(3), nullable=False, server_default=text("'INR'"))
    reminder_days_before: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default=text("2"))
    admission_fee_paise: Mapped[int] = mapped_column(BigInteger, nullable=False, server_default=text("0"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class Owner(Base):
    __tablename__ = "owners"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    firebase_uid: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


from sqlalchemy import Index, func  # noqa: E402

Index("owners_email_key", func.lower(Owner.email), unique=True)
