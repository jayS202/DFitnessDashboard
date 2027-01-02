from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Text, cast, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.owner_context import current_owner_id
from app.models.audit import AuditLog
from app.models.catalog import Membership
from app.models.gym import GymSetting
from app.models.enums import MembershipStatus, NotificationType, PaymentMethod, PaymentStatus
from app.models.member import Member
from app.models.messaging import OwnerNotification
from app.services.reminder_service import create_expiry_reminder_if_missing
from app.models.payment import Payment
from app.schemas.payment import PaymentCreate


class PaymentNotFoundError(Exception):
    pass


class PaymentConflictError(Exception):
    pass


class PaymentValidationError(Exception):
    pass


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _calculate_payment_amounts(
    membership_price_paise: int,
    configured_admission_fee_paise: int,
    charge_admission_fee: bool,
) -> tuple[int, int]:
    admission_fee_paise = configured_admission_fee_paise if charge_admission_fee else 0
    total_amount_paise = membership_price_paise + admission_fee_paise
    if admission_fee_paise < 0 or total_amount_paise > 9_007_199_254_740_991:
        raise PaymentValidationError("The total payment amount exceeds the supported INR limit.")
    return total_amount_paise, admission_fee_paise


def _get_payment_or_raise(db: Session, payment_id: UUID) -> Payment:
    payment = db.scalar(select(Payment).where(Payment.id == payment_id))
    if payment is None:
        raise PaymentNotFoundError(f"Payment {payment_id} was not found")
    return payment


def _payment_snapshot(payment: Payment) -> dict:
    return {
        "id": str(payment.id),
        "membership_id": str(payment.membership_id),
        "amount_paise": payment.amount_paise,
        "admission_fee_paise": payment.admission_fee_paise,
        "currency": payment.currency.strip(),
        "method": payment.method.value,
        "status": payment.status.value,
        "provider": payment.provider,
        "provider_link_id": payment.provider_link_id,
        "provider_payment_id": payment.provider_payment_id,
        "payment_link_url": payment.payment_link_url,
        "paid_at": payment.paid_at.isoformat() if payment.paid_at else None,
        "failure_reason": payment.failure_reason,
        "reference": payment.reference,
        "notes": payment.notes,
    }


def _membership_snapshot(membership: Membership) -> dict:
    return {
        "id": str(membership.id),
        "member_id": str(membership.member_id),
        "status": membership.status.value,
        "paid_at": membership.paid_at.isoformat() if membership.paid_at else None,
        "cancelled_at": membership.cancelled_at.isoformat() if membership.cancelled_at else None,
    }


def _record_audit(
    db: Session,
    *,
    entity_type: str,
    entity_id: UUID,
    action: str,
    old_values: dict | None,
    new_values: dict | None,
) -> None:
    db.add(
        AuditLog(
            owner_id=current_owner_id(db),
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            old_values=old_values,
            new_values=new_values,
        )
    )


def _commit_or_raise(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        detail = str(getattr(exc, "orig", exc)).lower()
        if "payments_one_pending_key" in detail or "payments_one_success_key" in detail or "unique" in detail:
            raise PaymentConflictError(
                "This membership already has a pending or successful payment. Cancel its pending attempt before creating another."
            ) from exc
        raise PaymentConflictError("The payment operation conflicts with a database constraint") from exc


def list_payments(
    db: Session,
    *,
    search: str | None,
    membership_id: UUID | None,
    payment_status: PaymentStatus | None,
    method: PaymentMethod | None,
    page: int,
    page_size: int,
) -> tuple[list[Payment], int]:
    filters = []
    if membership_id is not None:
        filters.append(Payment.membership_id == membership_id)
    if payment_status is not None:
        filters.append(Payment.status == payment_status)
    if method is not None:
        filters.append(Payment.method == method)

    cleaned_search = search.strip() if search else ""
    if cleaned_search:
        pattern = f"%{cleaned_search}%"
        filters.append(
            or_(
                cast(Payment.id, Text).ilike(pattern),
                Payment.reference.ilike(pattern),
                Payment.provider_payment_id.ilike(pattern),
                Payment.provider_link_id.ilike(pattern),
                Payment.notes.ilike(pattern),
                Membership.plan_name.ilike(pattern),
                Member.full_name.ilike(pattern),
                Member.phone.ilike(pattern),
                Member.email.ilike(pattern),
            )
        )

    base = (
        select(Payment)
        .join(Membership, Membership.id == Payment.membership_id)
        .join(Member, Member.id == Membership.member_id)
        .where(*filters)
    )
    total = db.scalar(
        select(func.count()).select_from(
            base.with_only_columns(Payment.id).order_by(None).subquery()
        )
    ) or 0
    statement = (
        base.order_by(Payment.created_at.desc(), Payment.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(db.scalars(statement).all()), total


def get_payment(db: Session, payment_id: UUID) -> Payment:
    return _get_payment_or_raise(db, payment_id)


def create_payment(db: Session, payload: PaymentCreate) -> Payment:
    # Serialize payment creation per membership. This prevents concurrent requests
    # from creating two active payment attempts for the same membership.
    membership = db.scalar(
        select(Membership)
        .where(Membership.id == payload.membership_id)
        .with_for_update()
    )
    if membership is None:
        raise PaymentValidationError("Select an existing membership")
    if membership.status != MembershipStatus.pending_payment:
        raise PaymentValidationError("Only memberships awaiting payment can receive a payment record")

    member = db.get(Member, membership.member_id)
    if member is None or member.archived_at is not None:
        raise PaymentValidationError("The member is unavailable or archived")

    existing_blocking = db.scalar(
        select(Payment.id).where(
            Payment.membership_id == membership.id,
            Payment.status.in_([PaymentStatus.pending, PaymentStatus.succeeded]),
        ).limit(1)
    )
    if existing_blocking is not None:
        raise PaymentConflictError(
            "This membership already has a pending or successful payment. Cancel its pending attempt before recording another."
        )

    now = _now_utc()
    is_online = payload.method == PaymentMethod.online_link
    gym_settings = db.scalar(
        select(GymSetting).where(GymSetting.id == 1).with_for_update()
    )
    if payload.charge_admission_fee and gym_settings is None:
        raise PaymentValidationError(
            "Gym settings are unavailable. Reload settings before applying the admission fee."
        )
    # The fee value comes from server-side gym settings, never from browser-supplied money.
    total_amount_paise, admission_fee_paise = _calculate_payment_amounts(
        membership.price,
        int(gym_settings.admission_fee_paise) if gym_settings is not None else 0,
        payload.charge_admission_fee,
    )
    payment = Payment(
        membership_id=membership.id,
        amount_paise=total_amount_paise,
        admission_fee_paise=admission_fee_paise,
        currency="INR",
        method=payload.method,
        status=PaymentStatus.pending if is_online else PaymentStatus.succeeded,
        # No provider is configured in this milestone. An online_link record remains
        # pending with no fabricated URL/provider IDs until a real gateway is integrated.
        provider=None,
        provider_link_id=None,
        provider_payment_id=None,
        payment_link_url=None,
        link_expires_at=None,
        paid_at=None if is_online else now,
        failure_reason=None,
        reference=payload.reference,
        notes=payload.notes,
        recorded_by=current_owner_id(db),
        created_at=now,
        updated_at=now,
    )
    db.add(payment)
    db.flush()

    _record_audit(
        db,
        entity_type="payment",
        entity_id=payment.id,
        action="created",
        old_values=None,
        new_values=_payment_snapshot(payment),
    )

    if not is_online:
        old_membership = _membership_snapshot(membership)
        membership.status = MembershipStatus.paid
        membership.paid_at = now
        membership.updated_at = now
        db.flush()
        _record_audit(
            db,
            entity_type="membership",
            entity_id=membership.id,
            action="payment_succeeded",
            old_values=old_membership,
            new_values=_membership_snapshot(membership),
        )
        create_expiry_reminder_if_missing(db, membership, member)
        db.add(
            OwnerNotification(
                type=NotificationType.payment_succeeded,
                title="Payment received",
                message=(
                    f"A payment of ₹{(Decimal(payment.amount_paise) / Decimal(100)):,.2f} "
                    f"was recorded for {membership.plan_name}."
                ),
                member_id=member.id,
                membership_id=membership.id,
                payment_id=payment.id,
            )
        )

    _commit_or_raise(db)
    return _get_payment_or_raise(db, payment.id)


def cancel_pending_payment(
    db: Session,
    payment_id: UUID,
    reason: str | None,
) -> Payment:
    payment = db.scalar(
        select(Payment).where(Payment.id == payment_id).with_for_update()
    )
    if payment is None:
        raise PaymentNotFoundError(f"Payment {payment_id} was not found")
    if payment.status == PaymentStatus.cancelled:
        return payment
    if payment.status != PaymentStatus.pending or payment.method != PaymentMethod.online_link:
        raise PaymentValidationError("Only a pending online payment request can be cancelled")

    old_values = _payment_snapshot(payment)
    payment.status = PaymentStatus.cancelled
    payment.failure_reason = reason or "Cancelled by gym owner"
    payment.paid_at = None
    payment.updated_at = _now_utc()
    db.flush()
    _record_audit(
        db,
        entity_type="payment",
        entity_id=payment.id,
        action="cancelled",
        old_values=old_values,
        new_values=_payment_snapshot(payment),
    )
    _commit_or_raise(db)
    return _get_payment_or_raise(db, payment.id)
