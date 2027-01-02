import pytest
from pydantic import ValidationError

from app.schemas.gym_settings import GymSettingsUpdate


def test_accepts_valid_settings_update() -> None:
    payload = GymSettingsUpdate(
        name="  Iron House  ",
        address=" Hassan ",
        phone=" +919876543210 ",
        email=" gym@example.com ",
        reminder_days_before=7,
    )
    assert payload.name == "Iron House"
    assert payload.address == "Hassan"
    assert payload.phone == "+919876543210"
    assert payload.email == "gym@example.com"
    assert payload.reminder_days_before == 7


@pytest.mark.parametrize("days", [-1, 31, 100])
def test_rejects_reminder_timing_out_of_range(days: int) -> None:
    with pytest.raises(ValidationError):
        GymSettingsUpdate(reminder_days_before=days)


def test_accepts_zero_reminder_days() -> None:
    assert GymSettingsUpdate(reminder_days_before=0).reminder_days_before == 0


def test_rejects_blank_name() -> None:
    with pytest.raises(ValidationError):
        GymSettingsUpdate(name="   ")


def test_rejects_invalid_email() -> None:
    with pytest.raises(ValidationError):
        GymSettingsUpdate(email="not-an-email")


def test_empty_update_is_rejected() -> None:
    with pytest.raises(ValidationError):
        GymSettingsUpdate()


def test_empty_optional_contact_fields_normalize_to_none() -> None:
    payload = GymSettingsUpdate(address=" ", phone="", email=" ")
    assert payload.address is None
    assert payload.phone is None
    assert payload.email is None


def test_accepts_zero_admission_fee() -> None:
    assert GymSettingsUpdate(admission_fee_paise=0).admission_fee_paise == 0


def test_accepts_positive_admission_fee_in_paise() -> None:
    assert GymSettingsUpdate(admission_fee_paise=12500).admission_fee_paise == 12500


@pytest.mark.parametrize("fee", [-1, 9_007_199_254_740_992])
def test_rejects_invalid_admission_fee(fee: int) -> None:
    with pytest.raises(ValidationError):
        GymSettingsUpdate(admission_fee_paise=fee)


def test_rejects_null_admission_fee() -> None:
    with pytest.raises(ValidationError):
        GymSettingsUpdate(admission_fee_paise=None)
