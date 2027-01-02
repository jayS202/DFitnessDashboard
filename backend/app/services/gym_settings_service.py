from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.models.gym import GymSetting
from app.schemas.gym_settings import GymSettingsUpdate


class GymSettingsValidationError(Exception):
    pass


def _ensure_settings_row(db: Session) -> GymSetting:
    # Single-gym application: id=1 is the only permitted settings row.
    statement = (
        pg_insert(GymSetting)
        .values(
            id=1,
            name="Your Gym",
            timezone="Asia/Kolkata",
            currency="INR",
            reminder_days_before=2,
            admission_fee_paise=0,
        )
        .on_conflict_do_nothing(index_elements=[GymSetting.id])
    )
    db.execute(statement)
    db.commit()
    settings_row = db.scalar(select(GymSetting).where(GymSetting.id == 1))
    if settings_row is None:
        raise RuntimeError("Unable to initialize the gym settings row")
    return settings_row


def get_gym_settings(db: Session) -> GymSetting:
    existing = db.scalar(select(GymSetting).where(GymSetting.id == 1))
    return existing if existing is not None else _ensure_settings_row(db)


def update_gym_settings(db: Session, payload: GymSettingsUpdate) -> GymSetting:
    values = payload.model_dump(exclude_unset=True)
    if not values:
        raise GymSettingsValidationError("Provide at least one setting to update")
    if "name" in values and (values["name"] is None or not values["name"].strip()):
        raise GymSettingsValidationError("Gym name cannot be empty")

    row = db.scalar(
        select(GymSetting).where(GymSetting.id == 1).with_for_update()
    )
    if row is None:
        row = _ensure_settings_row(db)
        row = db.scalar(
            select(GymSetting).where(GymSetting.id == 1).with_for_update()
        )
    if row is None:
        raise RuntimeError("Unable to load the gym settings row")

    for field, value in values.items():
        setattr(row, field, value)

    # These regional defaults are fixed by this release and are not client-editable.
    row.timezone = "Asia/Kolkata"
    row.currency = "INR"
    row.updated_at = datetime.now(timezone.utc)

    db.add(row)
    db.commit()
    db.refresh(row)
    return row
