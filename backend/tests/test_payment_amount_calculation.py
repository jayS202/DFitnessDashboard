from app.services.payment_service import (
    PaymentValidationError,
    _calculate_payment_amounts,
)


def test_payment_amount_without_admission_fee() -> None:
    assert _calculate_payment_amounts(100_000, 25_000, False) == (100_000, 0)


def test_payment_amount_includes_selected_admission_fee() -> None:
    assert _calculate_payment_amounts(100_000, 25_000, True) == (125_000, 25_000)


def test_payment_amount_rejects_unsafe_total() -> None:
    try:
        _calculate_payment_amounts(9_007_199_254_740_000, 1_000, True)
    except PaymentValidationError:
        pass
    else:
        raise AssertionError("Unsafe payment total should be rejected")


def test_payment_amount_rejects_negative_configured_fee_when_selected() -> None:
    try:
        _calculate_payment_amounts(100_000, -1, True)
    except PaymentValidationError:
        pass
    else:
        raise AssertionError("Negative configured admission fee should be rejected")
