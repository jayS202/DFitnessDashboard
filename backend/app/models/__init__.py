# Import every model here so Alembic can discover the complete metadata.
from app.models.gym import GymSetting, Owner
from app.models.member import Member, MemberWorkoutGoal
from app.models.catalog import Membership, Plan
from app.models.payment import Payment, PaymentEvent
from app.models.messaging import OwnerNotification, WhatsAppReminder
from app.models.audit import AuditLog

__all__ = [
    "GymSetting", "Owner", "Member", "MemberWorkoutGoal", "Plan",
    "Membership", "Payment", "PaymentEvent", "WhatsAppReminder",
    "OwnerNotification", "AuditLog",
]
