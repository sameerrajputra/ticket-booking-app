-- 001_initialize.sql
-- Core schema. Money is stored as integer cents; timestamps as timestamptz (UTC),
-- so globally distributed clients can render them in their own time zone.

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid()

CREATE TABLE events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  venue       text        NOT NULL,
  venue_timezone text     NOT NULL DEFAULT 'UTC',
  starts_at   timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ticket_tiers (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id           uuid    NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  code               text    NOT NULL,          -- 'VIP' | 'FRONT_ROW' | 'GA'
  name               text    NOT NULL,
  price_cents        integer NOT NULL CHECK (price_cents >= 0),
  total_quantity     integer NOT NULL CHECK (total_quantity >= 0),
  available_quantity integer NOT NULL,
  sort_order         integer NOT NULL DEFAULT 0,

  -- Last line of defence against overselling: even if application code had a
  -- bug, the database refuses any write that drives stock below zero or above
  -- the original total.
  CONSTRAINT available_non_negative CHECK (available_quantity >= 0),
  CONSTRAINT available_within_total CHECK (available_quantity <= total_quantity),
  CONSTRAINT tier_code_unique_per_event UNIQUE (event_id, code)
);

CREATE INDEX ticket_tiers_event_idx ON ticket_tiers(event_id);

CREATE TYPE booking_status AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'EXPIRED');

CREATE TABLE bookings (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id           uuid           NOT NULL REFERENCES events(id),
  user_id            text           NOT NULL,   -- mocked user, no auth in scope
  status             booking_status NOT NULL DEFAULT 'PENDING',
  idempotency_key    text           NOT NULL,
  -- Hash of the normalised request body; the same key with a different body is rejected
  request_hash       text           NOT NULL,
  total_amount_cents integer        NOT NULL CHECK (total_amount_cents >= 0),
  failure_reason     text,
  expires_at         timestamptz    NOT NULL,   -- when a PENDING hold lapses
  created_at         timestamptz    NOT NULL DEFAULT now(),
  updated_at         timestamptz    NOT NULL DEFAULT now(),

  -- Idempotency: one logical booking per (event, user, key). Concurrent
  -- duplicates block on this unique index
  CONSTRAINT bookings_idempotency_unique UNIQUE (event_id, user_id, idempotency_key)
);

-- Lets the expiry sweeper find stale holds without scanning every booking.
CREATE INDEX bookings_pending_expiry_idx ON bookings(expires_at) WHERE status = 'PENDING';
CREATE INDEX bookings_user_idx ON bookings(user_id, created_at DESC);

CREATE TABLE booking_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id       uuid    NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  ticket_tier_id   uuid    NOT NULL REFERENCES ticket_tiers(id),
  quantity         integer NOT NULL CHECK (quantity > 0),
  -- Price snapshot: Even if the booking price changes later
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
  CONSTRAINT booking_items_one_row_per_tier UNIQUE (booking_id, ticket_tier_id)
);

CREATE INDEX booking_items_booking_idx ON booking_items(booking_id);
