from calendar import month_abbr
from datetime import date, datetime, timedelta
from math import ceil
from zoneinfo import ZoneInfo

from sqlalchemy import Date, cast, func, literal_column, select
from sqlalchemy.orm import Session

from app.models.catalog import Membership
from app.models.enums import MembershipStatus, PaymentStatus
from app.models.member import Member
from app.models.payment import Payment
from app.schemas.report import ReportRange, ReportSummary

GYM_TIMEZONE = ZoneInfo("Asia/Kolkata")
WEEKDAY_LABELS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")


def gym_today() -> date:
    return datetime.now(GYM_TIMEZONE).date()


def get_report_period(range_key: ReportRange, today: date | None = None) -> tuple[date, date]:
    """Return inclusive Asia/Kolkata calendar dates for the requested report range."""
    end = today or gym_today()
    if range_key == "12m":
        month_index = end.year * 12 + end.month - 1 - 11
        start_year, start_month_zero = divmod(month_index, 12)
        start = date(start_year, start_month_zero + 1, 1)
    else:
        days = {"7d": 7, "30d": 30, "90d": 90}[range_key]
        start = end - timedelta(days=days - 1)
    return start, end


def build_bucket_starts(range_key: ReportRange, start_date: date, end_date: date) -> list[date]:
    if range_key == "12m":
        starts: list[date] = []
        year, month = start_date.year, start_date.month
        while (year, month) <= (end_date.year, end_date.month):
            starts.append(date(year, month, 1))
            year, month = (year + 1, 1) if month == 12 else (year, month + 1)
        return starts

    total_days = (end_date - start_date).days + 1
    count = {"7d": 7, "30d": 5, "90d": 6}[range_key]
    return [start_date + timedelta(days=(index * total_days) // count) for index in range(count)]


def bucket_index(
    day: date,
    start_date: date,
    end_date: date,
    count: int,
    range_key: ReportRange | None = None,
) -> int:
    if range_key == "12m":
        index = (day.year - start_date.year) * 12 + day.month - start_date.month
        return min(count - 1, max(0, index))

    day_offset = (day - start_date).days
    total_days = max(1, (end_date - start_date).days + 1)
    # Equivalent to ceil(((day_offset + 1) * count) / total_days) - 1.
    index = ceil((day_offset + 1) * count / total_days) - 1
    return min(count - 1, max(0, index))


def bucket_label(range_key: ReportRange, bucket_start: date) -> str:
    if range_key == "7d":
        return WEEKDAY_LABELS[bucket_start.weekday()]
    if range_key == "12m":
        return month_abbr[bucket_start.month]
    return bucket_start.strftime("%d %b")


def _local_calendar_date(column):
    # Render the fixed timezone as a SQL literal. If it is a bound parameter,
    # each occurrence can compile to a different PostgreSQL parameter ($1, $2, ...).
    # PostgreSQL then treats the SELECT and GROUP BY expressions as different
    # expressions even when the runtime values are identical.
    timezone_literal = literal_column("'Asia/Kolkata'")
    return cast(func.timezone(timezone_literal, column), Date)


def _count(db: Session, *criteria) -> int:
    return int(db.scalar(select(func.count()).select_from(Membership).where(*criteria)) or 0)


def _payment_row(payment: Payment, member: Member) -> dict:
    return {
        "id": payment.id,
        "membership_id": payment.membership_id,
        "member_id": member.id,
        "member_name": member.full_name,
        "created_at": payment.created_at,
        "paid_at": payment.paid_at,
        "method": payment.method,
        "status": payment.status,
        "amount_paise": payment.amount_paise,
        "admission_fee_paise": payment.admission_fee_paise,
        "reference": payment.reference,
    }


def get_report(db: Session, range_key: ReportRange) -> ReportSummary:
    today = gym_today()
    start_date, end_date = get_report_period(range_key, today)
    payment_created_day = _local_calendar_date(Payment.created_at)
    payment_paid_day = _local_calendar_date(Payment.paid_at)
    member_created_day = _local_calendar_date(Member.created_at)

    period_payment_rows = db.execute(
        select(Payment, Member)
        .join(Membership, Membership.id == Payment.membership_id)
        .join(Member, Member.id == Membership.member_id)
        .where(payment_created_day.between(start_date, end_date))
        .order_by(Payment.created_at.desc(), Payment.id.asc())
    ).all()
    period_payments = [_payment_row(payment, member) for payment, member in period_payment_rows]
    payment_records_count = len(period_payments)
    period_success_count = sum(1 for item in period_payments if item["status"] == PaymentStatus.succeeded)

    successful_filter = (
        Payment.status == PaymentStatus.succeeded,
        payment_paid_day.between(start_date, end_date),
    )
    revenue_paise = int(
        db.scalar(select(func.coalesce(func.sum(Payment.amount_paise), 0)).where(*successful_filter)) or 0
    )
    successful_payment_count = int(
        db.scalar(select(func.count(Payment.id)).where(*successful_filter)) or 0
    )
    average_payment_paise = round(revenue_paise / successful_payment_count) if successful_payment_count else 0
    success_rate = round(period_success_count / payment_records_count * 100) if payment_records_count else 0
    all_time_revenue_paise = int(
        db.scalar(
            select(func.coalesce(func.sum(Payment.amount_paise), 0)).where(
                Payment.status == PaymentStatus.succeeded
            )
        ) or 0
    )

    new_members = int(
        db.scalar(
            select(func.count(Member.id)).where(member_created_day.between(start_date, end_date))
        ) or 0
    )

    # Daily totals are grouped using the gym's calendar timezone, not the DB server timezone.
    revenue_daily_rows = db.execute(
        select(payment_paid_day.label("local_day"), func.coalesce(func.sum(Payment.amount_paise), 0))
        .where(*successful_filter)
        .group_by(payment_paid_day)
        .order_by(payment_paid_day)
    ).all()
    member_daily_rows = db.execute(
        select(member_created_day.label("local_day"), func.count(Member.id))
        .where(member_created_day.between(start_date, end_date))
        .group_by(member_created_day)
        .order_by(member_created_day)
    ).all()

    bucket_starts = build_bucket_starts(range_key, start_date, end_date)
    bucket_revenue = [0 for _ in bucket_starts]
    bucket_members = [0 for _ in bucket_starts]
    for day, amount in revenue_daily_rows:
        bucket_revenue[bucket_index(day, start_date, end_date, len(bucket_starts), range_key)] += int(amount or 0)
    for day, count in member_daily_rows:
        bucket_members[bucket_index(day, start_date, end_date, len(bucket_starts), range_key)] += int(count or 0)

    buckets = [
        {
            "label": bucket_label(range_key, bucket_start),
            "start_date": bucket_start,
            "revenue_paise": bucket_revenue[index],
            "members": bucket_members[index],
        }
        for index, bucket_start in enumerate(bucket_starts)
    ]

    active_filter = (
        Membership.status == MembershipStatus.paid,
        Membership.start_date <= today,
        Membership.end_date >= today,
    )
    pending_filter = (Membership.status == MembershipStatus.pending_payment,)
    upcoming_filter = (Membership.status == MembershipStatus.paid, Membership.start_date > today)
    expired_filter = (Membership.status == MembershipStatus.paid, Membership.end_date < today)
    cancelled_filter = (Membership.status == MembershipStatus.cancelled,)
    expiring_filter = (
        Membership.status == MembershipStatus.paid,
        Membership.end_date.between(today, today + timedelta(days=7)),
    )
    membership_total = int(db.scalar(select(func.count(Membership.id))) or 0)
    snapshot = {
        "active": _count(db, *active_filter),
        "pending_payment": _count(db, *pending_filter),
        "upcoming": _count(db, *upcoming_filter),
        "expired": _count(db, *expired_filter),
        "cancelled": _count(db, *cancelled_filter),
        "total": membership_total,
        "expiring_in_7_days": _count(db, *expiring_filter),
    }

    method_rows = db.execute(
        select(Payment.method, func.coalesce(func.sum(Payment.amount_paise), 0).label("amount_paise"))
        .where(*successful_filter)
        .group_by(Payment.method)
        .order_by(func.sum(Payment.amount_paise).desc())
    ).all()
    method_totals = [{"method": method, "amount_paise": int(amount or 0)} for method, amount in method_rows]

    top_plan_rows = db.execute(
        select(
            Membership.plan_name,
            func.count(Payment.id).label("payment_count"),
            func.coalesce(func.sum(Payment.amount_paise - Payment.admission_fee_paise), 0).label("revenue_paise"),
        )
        .join(Membership, Membership.id == Payment.membership_id)
        .where(*successful_filter)
        .group_by(Membership.plan_name)
        .order_by(func.count(Payment.id).desc(), func.sum(Payment.amount_paise - Payment.admission_fee_paise).desc(), Membership.plan_name.asc())
        .limit(5)
    ).all()
    top_plans = [
        {"name": name, "count": int(count), "revenue_paise": int(amount or 0)}
        for name, count, amount in top_plan_rows
    ]

    expiring_rows = db.execute(
        select(Membership, Member)
        .join(Member, Member.id == Membership.member_id)
        .where(*expiring_filter)
        .order_by(Membership.end_date.asc(), Member.full_name.asc())
        .limit(6)
    ).all()
    expiring_memberships = [
        {
            "id": membership.id,
            "member_id": member.id,
            "member_name": member.full_name,
            "plan_name": membership.plan_name,
            "end_date": membership.end_date,
            "days_remaining": max(0, (membership.end_date - today).days),
        }
        for membership, member in expiring_rows
    ]

    payment_payloads = period_payments
    recent_payments = payment_payloads[:7]

    return ReportSummary(
        range=range_key,
        today=today,
        start_date=start_date,
        end_date=end_date,
        revenue_paise=revenue_paise,
        successful_payment_count=successful_payment_count,
        new_members=new_members,
        payment_records_count=payment_records_count,
        success_rate=success_rate,
        average_payment_paise=average_payment_paise,
        all_time_revenue_paise=all_time_revenue_paise,
        membership_snapshot=snapshot,
        buckets=buckets,
        method_totals=method_totals,
        top_plans=top_plans,
        recent_payments=recent_payments,
        period_payments=payment_payloads,
        expiring_memberships=expiring_memberships,
    )
