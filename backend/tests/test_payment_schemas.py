import pytest
from pydantic import ValidationError

from app.models.enums import PaymentMethod
from app.schemas.payment import PaymentCancelRequest, PaymentCreate


def test_payment_create_normalizes_reference_and_notes():
    payload = PaymentCreate(
        membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
        method=PaymentMethod.upi,
        reference="  UPI-REF-001  ",
        notes="  Received at front desk  ",
    )
    assert payload.reference == "UPI-REF-001"
    assert payload.notes == "Received at front desk"


def test_payment_create_allows_empty_optional_text():
    payload = PaymentCreate(
        membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
        method="cash",
        reference="   ",
        notes=None,
    )
    assert payload.reference is None
    assert payload.notes is None


def test_payment_create_rejects_invalid_method():
    with pytest.raises(ValidationError):
        PaymentCreate(
            membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
            method="crypto",
        )


def test_payment_create_rejects_overlong_reference():
    with pytest.raises(ValidationError):
        PaymentCreate(
            membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
            method="upi",
            reference="x" * 121,
        )


def test_payment_create_rejects_client_supplied_amount():
    with pytest.raises(ValidationError):
        PaymentCreate(
            membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
            method="cash",
            amount_paise=1,
        )


def test_payment_cancel_normalizes_reason():
    payload = PaymentCancelRequest(reason="  Customer changed their mind  ")
    assert payload.reason == "Customer changed their mind"


def test_payment_cancel_allows_empty_reason():
    assert PaymentCancelRequest(reason=" ").reason is None


def test_payment_create_does_not_charge_admission_fee_by_default():
    payload = PaymentCreate(
        membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
        method="cash",
    )
    assert payload.charge_admission_fee is False


def test_payment_create_accepts_explicit_admission_fee_selection():
    payload = PaymentCreate(
        membership_id="2e9d7c9d-ae58-4df0-8a39-0ee1bb69f5f2",
        method="cash",
        charge_admission_fee=True,
    )
    assert payload.charge_admission_fee is True
