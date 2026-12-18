from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, Numeric, Text, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.models.enums import Gender, WorkoutGoal, pg_enum


class Member(Base):
    __tablename__ = "members"
    __table_args__ = (
        CheckConstraint("height_cm IS NULL OR height_cm BETWEEN 50 AND 250", name="height_cm_range"),
        CheckConstraint("weight_kg IS NULL OR weight_kg BETWEEN 20 AND 300", name="weight_kg_range"),
        CheckConstraint(
            "health_notes IS NULL OR btrim(health_notes) = '' OR health_consent_at IS NOT NULL",
            name="health_notes_consent_required",
        ),
        CheckConstraint(
            "whatsapp_opt_in = false OR whatsapp_opt_in_at IS NOT NULL",
            name="whatsapp_opt_in_timestamp_required",
        ),
    )

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    email: Mapped[str | None] = mapped_column(Text)
    date_of_birth: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[Gender | None] = mapped_column(pg_enum(Gender, "gender"))
    height_cm: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    weight_kg: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    address: Mapped[str | None] = mapped_column(Text)
    emergency_contact_name: Mapped[str | None] = mapped_column(Text)
    emergency_contact_phone: Mapped[str | None] = mapped_column(Text)
    emergency_contact_relation: Mapped[str | None] = mapped_column(Text)
    photo_path: Mapped[str | None] = mapped_column(Text)
    health_notes: Mapped[str | None] = mapped_column(Text)
    health_consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    whatsapp_opt_in: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    whatsapp_opt_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())


class MemberWorkoutGoal(Base):
    __tablename__ = "member_workout_goals"

    member_id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), primary_key=True)
    goal: Mapped[WorkoutGoal] = mapped_column(pg_enum(WorkoutGoal, "workout_goal"), primary_key=True)


from sqlalchemy import Index, func  # noqa: E402

Index("members_name_idx", func.lower(Member.full_name))
Index("members_email_idx", func.lower(Member.email))
