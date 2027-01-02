from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.models.enums import PaymentMethod, PaymentStatus

ReportRange = Literal["7d", "30d", "90d", "12m"]


class ReportBucket(BaseModel):
    label: str
    start_date: date
    revenue_paise: int
    members: int


class ReportMethodTotal(BaseModel):
    method: PaymentMethod
    amount_paise: int


class ReportTopPlan(BaseModel):
    name: str
    count: int
    revenue_paise: int


class ReportPaymentRow(BaseModel):
    id: UUID
    membership_id: UUID
    member_id: UUID
    member_name: str
    created_at: datetime
    paid_at: datetime | None
    method: PaymentMethod
    status: PaymentStatus
    amount_paise: int
    admission_fee_paise: int
    reference: str | None


class ReportExpiringMembership(BaseModel):
    id: UUID
    member_id: UUID
    member_name: str
    plan_name: str
    end_date: date
    days_remaining: int


class MembershipSnapshot(BaseModel):
    active: int
    pending_payment: int
    upcoming: int
    expired: int
    cancelled: int
    total: int
    expiring_in_7_days: int


class ReportSummary(BaseModel):
    range: ReportRange
    today: date
    start_date: date
    end_date: date
    revenue_paise: int
    successful_payment_count: int
    new_members: int
    payment_records_count: int
    success_rate: int
    average_payment_paise: int
    all_time_revenue_paise: int
    membership_snapshot: MembershipSnapshot
    buckets: list[ReportBucket]
    method_totals: list[ReportMethodTotal]
    top_plans: list[ReportTopPlan]
    recent_payments: list[ReportPaymentRow]
    period_payments: list[ReportPaymentRow]
    expiring_memberships: list[ReportExpiringMembership]
