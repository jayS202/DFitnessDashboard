from enum import Enum

from sqlalchemy import Enum as SAEnum


class DurationUnit(str, Enum):
    day = "day"
    month = "month"
    year = "year"


class WorkoutGoal(str, Enum):
    weight_loss = "weight_loss"
    weight_gain = "weight_gain"
    fitness = "fitness"
    bodybuilding = "bodybuilding"
    aerobics = "aerobics"
    health = "health"


class Gender(str, Enum):
    male = "male"
    female = "female"
    other = "other"
    prefer_not_to_say = "prefer_not_to_say"


class MembershipStatus(str, Enum):
    pending_payment = "pending_payment"
    paid = "paid"
    cancelled = "cancelled"


class PaymentMethod(str, Enum):
    cash = "cash"
    upi = "upi"
    card = "card"
    bank_transfer = "bank_transfer"
    cheque = "cheque"
    other = "other"
    online_link = "online_link"


class PaymentStatus(str, Enum):
    pending = "pending"
    succeeded = "succeeded"
    failed = "failed"
    expired = "expired"
    cancelled = "cancelled"


class ReminderStatus(str, Enum):
    queued = "queued"
    sent = "sent"
    delivered = "delivered"
    read = "read"
    failed = "failed"
    skipped = "skipped"


class NotificationType(str, Enum):
    payment_succeeded = "payment_succeeded"
    payment_failed = "payment_failed"
    payment_link_expired = "payment_link_expired"
    late_payment_review = "late_payment_review"
    reminder_failed = "reminder_failed"


def pg_enum(enum_class: type[Enum], name: str) -> SAEnum:
    return SAEnum(
        enum_class,
        name=name,
        native_enum=True,
        validate_strings=True,
        values_callable=lambda enum_cls: [item.value for item in enum_cls],
    )
