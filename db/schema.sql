-- Gym Dashboard: PostgreSQL schema (PostgreSQL 13+)
-- Money is stored in paise (INR x 100). Timestamps are UTC; calendar dates use the gym's timezone.

BEGIN;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

CREATE TYPE duration_unit AS ENUM ('day', 'month', 'year');

CREATE TYPE workout_goal AS ENUM (
    'weight_loss', 'weight_gain', 'fitness', 'bodybuilding', 'aerobics', 'health'
);

CREATE TYPE gender AS ENUM ('male', 'female', 'other', 'prefer_not_to_say');

CREATE TYPE membership_status AS ENUM ('pending_payment', 'paid', 'cancelled');

CREATE TYPE payment_method AS ENUM (
    'cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other', 'online_link'
);

CREATE TYPE payment_status AS ENUM ('pending', 'succeeded', 'failed', 'expired', 'cancelled');

CREATE TYPE reminder_status AS ENUM ('queued', 'sent', 'delivered', 'read', 'failed', 'skipped');

CREATE TYPE notification_type AS ENUM (
    'payment_succeeded', 'payment_failed', 'payment_link_expired',
    'late_payment_review', 'reminder_failed'
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

-- The start date counts as day one, so a 1-month plan from 1 Jan expires on 31 Jan.
CREATE FUNCTION membership_end_date(start_date date, duration_value integer, unit duration_unit)
RETURNS date
LANGUAGE sql IMMUTABLE STRICT AS $$
    SELECT (start_date + CASE unit
        WHEN 'day'   THEN make_interval(days   => duration_value)
        WHEN 'month' THEN make_interval(months => duration_value)
        WHEN 'year'  THEN make_interval(years  => duration_value)
    END)::date - 1;
$$;

-- ---------------------------------------------------------------------------
-- Gym settings (single row) and owner
-- ---------------------------------------------------------------------------

CREATE TABLE gym_settings (
    id                   smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    name                 text        NOT NULL CHECK (btrim(name) <> ''),
    address              text,
    phone                text,
    email                text,
    timezone             text        NOT NULL DEFAULT 'Asia/Kolkata',
    currency             char(3)     NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
    reminder_days_before smallint    NOT NULL DEFAULT 2 CHECK (reminder_days_before BETWEEN 0 AND 30),
    updated_at           timestamptz NOT NULL DEFAULT now()
);

-- Authentication is handled by Firebase; only the Firebase user ID is stored here.
CREATE TABLE owners (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    firebase_uid  text        NOT NULL UNIQUE CHECK (btrim(firebase_uid) <> ''),
    full_name     text        NOT NULL CHECK (btrim(full_name) <> ''),
    email         text        NOT NULL,
    last_login_at timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX owners_email_key ON owners (lower(email));

-- ---------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------

CREATE TABLE members (
    id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name                  text        NOT NULL CHECK (btrim(full_name) <> ''),
    phone                      text        NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
    email                      text,
    date_of_birth              date,
    gender                     gender,
    height_cm                  numeric(4,1) CHECK (height_cm BETWEEN 50 AND 250),
    weight_kg                  numeric(4,1) CHECK (weight_kg BETWEEN 20 AND 300),
    address                    text,
    emergency_contact_name     text,
    emergency_contact_phone    text CHECK (emergency_contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
    emergency_contact_relation text,
    photo_path                 text,
    -- Sensitive: stored only with the member's consent and visible only to the owner.
    health_notes               text,
    health_consent_at          timestamptz,
    whatsapp_opt_in            boolean     NOT NULL DEFAULT false,
    whatsapp_opt_in_at         timestamptz,
    archived_at                timestamptz,
    created_at                 timestamptz NOT NULL DEFAULT now(),
    updated_at                 timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT members_health_consent_chk
        CHECK (health_notes IS NULL OR health_consent_at IS NOT NULL),
    CONSTRAINT members_whatsapp_consent_chk
        CHECK (NOT whatsapp_opt_in OR whatsapp_opt_in_at IS NOT NULL)
);

CREATE UNIQUE INDEX members_phone_key ON members (phone);
CREATE INDEX members_name_idx ON members (lower(full_name));
CREATE INDEX members_email_idx ON members (lower(email));

CREATE TABLE member_workout_goals (
    member_id uuid         NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    goal      workout_goal NOT NULL,
    PRIMARY KEY (member_id, goal)
);

-- ---------------------------------------------------------------------------
-- Plans and memberships
-- ---------------------------------------------------------------------------

CREATE TABLE plans (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name           text          NOT NULL CHECK (btrim(name) <> ''),
    description    text,
    duration_value integer       NOT NULL CHECK (duration_value > 0),
    duration_unit  duration_unit NOT NULL,
    price_paise    bigint        NOT NULL CHECK (price_paise > 0),
    is_active      boolean       NOT NULL DEFAULT true,
    created_at     timestamptz   NOT NULL DEFAULT now(),
    updated_at     timestamptz   NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX plans_name_key ON plans (lower(name));

-- Plan name, duration and price are copied at enrollment so later plan edits
-- never change existing memberships.
CREATE TABLE memberships (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id            uuid              NOT NULL REFERENCES members (id),
    plan_id              uuid              NOT NULL REFERENCES plans (id),
    plan_name            text              NOT NULL,
    duration_value       integer           NOT NULL CHECK (duration_value > 0),
    duration_unit        duration_unit     NOT NULL,
    price_paise          bigint            NOT NULL CHECK (price_paise > 0),
    start_date           date              NOT NULL,
    end_date             date
        GENERATED ALWAYS AS (membership_end_date(start_date, duration_value, duration_unit)) STORED,
    status               membership_status NOT NULL DEFAULT 'pending_payment',
    overlap_acknowledged boolean           NOT NULL DEFAULT false,
    paid_at              timestamptz,
    cancelled_at         timestamptz,
    cancellation_reason  text,
    notes                text,
    created_by           uuid REFERENCES owners (id),
    created_at           timestamptz       NOT NULL DEFAULT now(),
    updated_at           timestamptz       NOT NULL DEFAULT now(),
    CONSTRAINT memberships_paid_chk      CHECK ((status = 'paid') = (paid_at IS NOT NULL)),
    CONSTRAINT memberships_cancelled_chk CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
); 

CREATE INDEX memberships_member_idx ON memberships (member_id, start_date DESC);
CREATE INDEX memberships_paid_end_idx ON memberships (end_date) WHERE status = 'paid';
CREATE INDEX memberships_pending_idx ON memberships (created_at) WHERE status = 'pending_payment';

-- ---------------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------------

-- A membership may have several attempts (e.g. a failed link, then cash),
-- but at most one pending and one succeeded payment, always for the full price.
CREATE TABLE payments (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    membership_id       uuid           NOT NULL REFERENCES memberships (id),
    amount_paise        bigint         NOT NULL CHECK (amount_paise > 0),
    currency            char(3)        NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
    method              payment_method NOT NULL,
    status              payment_status NOT NULL,
    provider            text,
    provider_link_id    text,
    provider_payment_id text,
    payment_link_url    text,
    link_expires_at     timestamptz,
    paid_at             timestamptz,
    failure_reason      text,
    reference           text,
    notes               text,
    recorded_by         uuid REFERENCES owners (id),
    created_at          timestamptz    NOT NULL DEFAULT now(),
    updated_at          timestamptz    NOT NULL DEFAULT now(),
    CONSTRAINT payments_paid_chk CHECK ((status = 'succeeded') = (paid_at IS NOT NULL)),
    CONSTRAINT payments_online_chk CHECK (
        method <> 'online_link'
        OR (provider IS NOT NULL AND provider_link_id IS NOT NULL AND payment_link_url IS NOT NULL)
    ),
    -- Offline payments are recorded once received; afterwards they can only be voided.
    CONSTRAINT payments_offline_chk CHECK (
        method = 'online_link' OR status IN ('succeeded', 'cancelled')
    )
);

CREATE UNIQUE INDEX payments_one_success_key ON payments (membership_id) WHERE status = 'succeeded';
CREATE UNIQUE INDEX payments_one_pending_key ON payments (membership_id) WHERE status = 'pending';
CREATE UNIQUE INDEX payments_provider_link_key ON payments (provider, provider_link_id)
    WHERE provider_link_id IS NOT NULL;
CREATE UNIQUE INDEX payments_provider_payment_key ON payments (provider, provider_payment_id)
    WHERE provider_payment_id IS NOT NULL;
CREATE INDEX payments_membership_idx ON payments (membership_id, created_at DESC);
CREATE INDEX payments_paid_at_idx ON payments (paid_at DESC) WHERE status = 'succeeded';

CREATE FUNCTION validate_payment() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    m memberships%ROWTYPE;
BEGIN
    IF NEW.status NOT IN ('pending', 'succeeded') THEN
        RETURN NEW;
    END IF;

    SELECT * INTO m FROM memberships WHERE id = NEW.membership_id;

    IF m.status = 'cancelled' THEN
        RAISE EXCEPTION 'Membership % is cancelled', NEW.membership_id;
    END IF;
    IF NEW.amount_paise <> m.price_paise THEN
        RAISE EXCEPTION 'Payment amount % must equal the membership price %',
            NEW.amount_paise, m.price_paise;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER payments_validate
    BEFORE INSERT OR UPDATE OF status, amount_paise, membership_id ON payments
    FOR EACH ROW EXECUTE FUNCTION validate_payment();

-- Raw provider callbacks; the unique event ID makes duplicate deliveries harmless.
CREATE TABLE payment_events (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    provider           text        NOT NULL,
    provider_event_id  text        NOT NULL,
    event_type         text        NOT NULL,
    payment_id         uuid REFERENCES payments (id),
    payload            jsonb       NOT NULL,
    signature_verified boolean     NOT NULL,
    received_at        timestamptz NOT NULL DEFAULT now(),
    processed_at       timestamptz,
    processing_error   text,
    UNIQUE (provider, provider_event_id)
);

CREATE INDEX payment_events_payment_idx ON payment_events (payment_id);
CREATE INDEX payment_events_unprocessed_idx ON payment_events (received_at) WHERE processed_at IS NULL;

-- ---------------------------------------------------------------------------
-- WhatsApp expiry reminders
-- ---------------------------------------------------------------------------

-- Rows are created by the daily reminder job, at most one per membership.
CREATE TABLE whatsapp_reminders (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    membership_id       uuid            NOT NULL UNIQUE REFERENCES memberships (id),
    reminder_date       date            NOT NULL,
    phone               text            NOT NULL,
    template_name       text,
    provider            text,
    provider_message_id text,
    status              reminder_status NOT NULL DEFAULT 'queued',
    attempts            smallint        NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    last_attempt_at     timestamptz,
    sent_at             timestamptz,
    delivered_at        timestamptz,
    failure_reason      text,
    skip_reason         text,
    created_at          timestamptz     NOT NULL DEFAULT now(),
    updated_at          timestamptz     NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX whatsapp_reminders_provider_msg_key ON whatsapp_reminders (provider, provider_message_id)
    WHERE provider_message_id IS NOT NULL;
CREATE INDEX whatsapp_reminders_open_idx ON whatsapp_reminders (reminder_date)
    WHERE status IN ('queued', 'failed');

-- ---------------------------------------------------------------------------
-- Owner notifications and audit log
-- ---------------------------------------------------------------------------

CREATE TABLE owner_notifications (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type          notification_type NOT NULL,
    title         text              NOT NULL,
    message       text              NOT NULL,
    member_id     uuid REFERENCES members (id),
    membership_id uuid REFERENCES memberships (id),
    payment_id    uuid REFERENCES payments (id),
    reminder_id   uuid REFERENCES whatsapp_reminders (id),
    read_at       timestamptz,
    created_at    timestamptz       NOT NULL DEFAULT now()
);

CREATE INDEX owner_notifications_recent_idx ON owner_notifications (created_at DESC);
CREATE INDEX owner_notifications_unread_idx ON owner_notifications (created_at DESC) WHERE read_at IS NULL;

CREATE TABLE audit_logs (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id    uuid REFERENCES owners (id),
    entity_type text        NOT NULL,
    entity_id   uuid        NOT NULL,
    action      text        NOT NULL,
    old_values  jsonb,
    new_values  jsonb,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

CREATE TRIGGER gym_settings_updated_at       BEFORE UPDATE ON gym_settings       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER owners_updated_at             BEFORE UPDATE ON owners             FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER members_updated_at            BEFORE UPDATE ON members            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER plans_updated_at              BEFORE UPDATE ON plans              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER memberships_updated_at        BEFORE UPDATE ON memberships        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payments_updated_at           BEFORE UPDATE ON payments           FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER whatsapp_reminders_updated_at BEFORE UPDATE ON whatsapp_reminders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------

-- Active/upcoming/expired is derived from today's date in the gym's timezone.
CREATE VIEW membership_overview AS
WITH today AS (
    SELECT (now() AT TIME ZONE timezone)::date AS d FROM gym_settings WHERE id = 1
)
SELECT
    ms.*,
    CASE
        WHEN ms.status <> 'paid'     THEN ms.status::text
        WHEN today.d < ms.start_date THEN 'upcoming'
        WHEN today.d > ms.end_date   THEN 'expired'
        ELSE 'active'
    END AS current_state,
    ms.end_date - today.d AS days_until_expiry
FROM memberships ms
CROSS JOIN today;

-- Paid memberships whose reminder is due today and has not been created yet.
CREATE VIEW due_expiry_reminders AS
WITH s AS (
    SELECT (now() AT TIME ZONE timezone)::date AS today, reminder_days_before FROM gym_settings WHERE id = 1
)
SELECT ms.id AS membership_id, ms.member_id, mb.full_name, mb.phone, ms.plan_name, ms.end_date
FROM memberships ms
JOIN members mb ON mb.id = ms.member_id
CROSS JOIN s
WHERE ms.status = 'paid'
  AND ms.end_date - s.reminder_days_before = s.today
  AND mb.archived_at IS NULL
  AND mb.whatsapp_opt_in
  AND NOT EXISTS (SELECT 1 FROM whatsapp_reminders r WHERE r.membership_id = ms.id)
  -- Skip the reminder if a paid renewal already continues the membership.
  AND NOT EXISTS (
      SELECT 1 FROM memberships nxt
      WHERE nxt.member_id = ms.member_id
        AND nxt.id <> ms.id
        AND nxt.status = 'paid'
        AND nxt.start_date <= ms.end_date + 1
        AND nxt.end_date > ms.end_date
  );

INSERT INTO gym_settings (name) VALUES ('My Gym');

COMMIT;
