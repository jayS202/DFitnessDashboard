from datetime import date

from sqlalchemy import DateTime, MetaData, Table, Column, func, select
from sqlalchemy.dialects import postgresql

from app.schemas.report import ReportSummary
from app.services.report_service import (
    _local_calendar_date,
    build_bucket_starts,
    bucket_index,
    get_report_period,
)


def test_seven_day_period_is_inclusive() -> None:
    start, end = get_report_period("7d", date(2026, 12, 27))
    assert start == date(2026, 12, 21)
    assert end == date(2026, 12, 27)


def test_thirty_day_period_is_inclusive() -> None:
    start, end = get_report_period("30d", date(2026, 12, 27))
    assert start == date(2026, 11, 28)
    assert end == date(2026, 12, 27)
    assert (end - start).days + 1 == 30


def test_ninety_day_period_is_inclusive() -> None:
    start, end = get_report_period("90d", date(2026, 12, 27))
    assert start == date(2026, 9, 29)
    assert (end - start).days + 1 == 90


def test_twelve_month_period_starts_on_first_day_of_month() -> None:
    start, end = get_report_period("12m", date(2026, 12, 27))
    assert start == date(2026, 1, 1)
    assert end == date(2026, 12, 27)


def test_twelve_month_period_handles_january_year_boundary() -> None:
    start, _ = get_report_period("12m", date(2027, 1, 4))
    assert start == date(2026, 2, 1)


def test_bucket_counts_match_report_ranges() -> None:
    start = date(2026, 1, 1)
    end = date(2026, 12, 27)
    assert len(build_bucket_starts("7d", date(2026, 12, 21), date(2026, 12, 27))) == 7
    assert len(build_bucket_starts("30d", date(2026, 11, 28), date(2026, 12, 27))) == 5
    assert len(build_bucket_starts("90d", date(2026, 9, 29), date(2026, 12, 27))) == 6
    assert len(build_bucket_starts("12m", start, end)) == 12


def test_bucket_index_assigns_first_and_last_day_to_valid_buckets() -> None:
    start = date(2026, 11, 28)
    end = date(2026, 12, 27)
    assert bucket_index(start, start, end, 5) == 0
    assert bucket_index(end, start, end, 5) == 4


def test_report_response_schema_accepts_paise_and_snapshot_fields() -> None:
    response = ReportSummary.model_validate({
        "range": "30d",
        "today": "2026-12-27",
        "start_date": "2026-11-28",
        "end_date": "2026-12-27",
        "revenue_paise": 150000,
        "successful_payment_count": 1,
        "new_members": 2,
        "payment_records_count": 2,
        "success_rate": 50,
        "average_payment_paise": 150000,
        "all_time_revenue_paise": 500000,
        "membership_snapshot": {
            "active": 1,
            "pending_payment": 1,
            "upcoming": 0,
            "expired": 2,
            "cancelled": 0,
            "total": 4,
            "expiring_in_7_days": 1,
        },
        "buckets": [{"label": "28 Nov", "start_date": "2026-11-28", "revenue_paise": 150000, "members": 1}],
        "method_totals": [{"method": "upi", "amount_paise": 150000}],
        "top_plans": [{"name": "Monthly", "count": 1, "revenue_paise": 150000}],
        "recent_payments": [],
        "period_payments": [],
        "expiring_memberships": [],
    })
    assert response.revenue_paise == 150000
    assert response.membership_snapshot.total == 4
    assert response.method_totals[0].amount_paise == 150000


def test_twelve_month_buckets_are_calendar_months() -> None:
    starts = build_bucket_starts("12m", date(2026, 1, 1), date(2026, 12, 27))
    assert starts[0] == date(2026, 1, 1)
    assert starts[1] == date(2026, 2, 1)
    assert starts[-1] == date(2026, 12, 1)
    assert len(starts) == 12


def test_twelve_month_bucket_index_uses_calendar_month() -> None:
    start = date(2026, 1, 1)
    end = date(2026, 12, 27)
    assert bucket_index(date(2026, 2, 18), start, end, 12, "12m") == 1
    assert bucket_index(date(2026, 12, 27), start, end, 12, "12m") == 11


def test_local_calendar_date_uses_a_literal_timezone_for_grouping() -> None:
    metadata = MetaData()
    payments = Table(
        "payments",
        metadata,
        Column("paid_at", DateTime(timezone=True)),
    )
    local_day = _local_calendar_date(payments.c.paid_at)
    statement = (
        select(local_day.label("local_day"), func.count())
        .group_by(local_day)
        .order_by(local_day)
    )

    compiled = statement.compile(dialect=postgresql.dialect())
    sql = str(compiled)

    # The same expression must appear verbatim in SELECT, GROUP BY and ORDER BY.
    expression = "CAST(timezone('Asia/Kolkata', payments.paid_at) AS DATE)"
    assert sql.count(expression) == 3
    # No timezone bind parameter can diverge between SELECT and GROUP BY.
    assert "Asia/Kolkata" not in compiled.params.values()


def test_report_payment_row_exposes_admission_fee_snapshot() -> None:
    from uuid import uuid4

    from app.schemas.report import ReportPaymentRow

    payment = ReportPaymentRow.model_validate({
        "id": str(uuid4()),
        "membership_id": str(uuid4()),
        "member_id": str(uuid4()),
        "member_name": "Test Member",
        "created_at": "2027-01-02T10:00:00+05:30",
        "paid_at": "2027-01-02T10:00:00+05:30",
        "method": "cash",
        "status": "succeeded",
        "amount_paise": 112500,
        "admission_fee_paise": 12500,
        "reference": None,
    })
    assert payment.amount_paise == 112500
    assert payment.admission_fee_paise == 12500
