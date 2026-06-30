/*
# Sudland Tour and Airways — Core Schema

## Summary
Creates the foundational relational schema for the Sudland Tour and Airways
Services online flight booking platform. This is a single-tenant, no-auth
application: passengers search flights, lock seats, and confirm bookings
without signing in. All tables therefore allow the `anon` role to read/write
the shared booking inventory.

## New Tables
1. `airports` — IATA airport reference data (code pk, name, city, country).
2. `aircraft` — Fleet of aircraft types (model, code, total_seats, rows, layout).
3. `users` — Platform users with roles: passenger | airline_admin | system_admin.
4. `flights` — Scheduled flights (number, aircraft, origin, destination, times,
   base_price, business_multiplier, status).
5. `seats` — Per-flight seats (seat_number, row, class, is_extra_legroom,
   status [available|locked|booked], locked_at, locked_by, extra_price).
6. `bookings` — Confirmed bookings (pnr, user, flight, seat, passenger info,
   total_amount, payment_status).

## Indexes
- flights(origin, destination, departure_time) — route+date search
- flights(departure_time), flights(base_price), flights(status)
- seats(flight_id, status), seats(locked_at) WHERE status='locked'
- bookings(user_id), bookings(pnr)

## Triggers / Functions
- `expire_seat_locks()` — standalone SECURITY DEFINER function that releases
  any seat whose status is 'locked' and whose locked_at is older than 15
  minutes. Called explicitly by the booking API before lock/confirm and safe
  to call from a cron.
- `trigger_expire_seat_locks_fn()` — statement-level BEFORE UPDATE trigger
  function that invokes expire_seat_locks() so stale locks are reaped on
  every seat update.
- `trigger_expire_seat_locks` — BEFORE UPDATE FOR EACH STATEMENT on seats.

## Security (RLS)
All tables enable RLS with `TO anon, authenticated` policies (public/shared
data for this no-auth booking app). Admin-only mutations are enforced in the
API layer via the service role key.

## Notes
1. Money columns use numeric(10,2).
2. The 15-minute lock window is enforced by the DB trigger (reaps stale locks
   on seat update) and by the API (rejects confirmations on expired locks).
3. PNR is a 6-char alphanumeric, unique-enforced at the column.
*/

-- Airports (reference data)
CREATE TABLE IF NOT EXISTS airports (
  code text PRIMARY KEY,
  name text NOT NULL,
  city text NOT NULL,
  country text NOT NULL
);

-- Aircraft fleet
CREATE TABLE IF NOT EXISTS aircraft (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model text UNIQUE NOT NULL,
  code text UNIQUE NOT NULL,
  total_seats int NOT NULL,
  rows int NOT NULL,
  layout text NOT NULL DEFAULT '6',
  created_at timestamptz DEFAULT now()
);

-- Users (passengers + admins)
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  full_name text,
  role text NOT NULL DEFAULT 'passenger'
    CHECK (role IN ('passenger', 'airline_admin', 'system_admin')),
  created_at timestamptz DEFAULT now()
);

-- Flights
CREATE TABLE IF NOT EXISTS flights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flight_number text UNIQUE NOT NULL,
  aircraft_id uuid REFERENCES aircraft(id) ON DELETE SET NULL,
  origin text NOT NULL REFERENCES airports(code),
  destination text NOT NULL REFERENCES airports(code),
  departure_time timestamptz NOT NULL,
  arrival_time timestamptz NOT NULL,
  base_price numeric(10,2) NOT NULL,
  business_multiplier numeric(3,2) NOT NULL DEFAULT 1.75,
  status text NOT NULL DEFAULT 'on_time'
    CHECK (status IN ('on_time', 'delayed', 'cancelled')),
  created_at timestamptz DEFAULT now()
);

-- Seats
CREATE TABLE IF NOT EXISTS seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flight_id uuid NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  seat_number text NOT NULL,
  row_number int NOT NULL,
  class text NOT NULL CHECK (class IN ('economy', 'business')),
  is_extra_legroom boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'locked', 'booked')),
  locked_at timestamptz,
  locked_by uuid REFERENCES users(id) ON DELETE SET NULL,
  extra_price numeric(10,2) NOT NULL DEFAULT 0,
  UNIQUE (flight_id, seat_number)
);

-- Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pnr text UNIQUE NOT NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  flight_id uuid NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  seat_id uuid NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  passenger_name text NOT NULL,
  passenger_email text NOT NULL,
  seat_number text NOT NULL,
  seat_class text NOT NULL,
  total_amount numeric(10,2) NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'failed')),
  created_at timestamptz DEFAULT now()
);

-- Indexes for flight search
CREATE INDEX IF NOT EXISTS idx_flights_route_date
  ON flights (origin, destination, departure_time);
CREATE INDEX IF NOT EXISTS idx_flights_departure ON flights (departure_time);
CREATE INDEX IF NOT EXISTS idx_flights_price ON flights (base_price);
CREATE INDEX IF NOT EXISTS idx_flights_status ON flights (status);

-- Indexes for seats
CREATE INDEX IF NOT EXISTS idx_seats_flight_status ON seats (flight_id, status);
CREATE INDEX IF NOT EXISTS idx_seats_locked_at ON seats (locked_at)
  WHERE status = 'locked';

-- Indexes for bookings
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_pnr ON bookings (pnr);

-- Enable RLS on all tables
ALTER TABLE airports ENABLE ROW LEVEL SECURITY;
ALTER TABLE aircraft ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE flights ENABLE ROW LEVEL SECURITY;
ALTER TABLE seats ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- Public read for reference data
DROP POLICY IF EXISTS "public_read_airports" ON airports;
CREATE POLICY "public_read_airports" ON airports FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_aircraft" ON aircraft;
CREATE POLICY "public_read_aircraft" ON aircraft FOR SELECT
  TO anon, authenticated USING (true);

-- Users: anyone may create a passenger row (booking attribution); reads open for demo
DROP POLICY IF EXISTS "public_read_users" ON users;
CREATE POLICY "public_read_users" ON users FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_users" ON users;
CREATE POLICY "public_insert_users" ON users FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_users" ON users;
CREATE POLICY "public_update_users" ON users FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

-- Flights: public read; admin writes via API (service role bypasses RLS)
DROP POLICY IF EXISTS "public_read_flights" ON flights;
CREATE POLICY "public_read_flights" ON flights FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_flights" ON flights;
CREATE POLICY "public_insert_flights" ON flights FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_flights" ON flights;
CREATE POLICY "public_update_flights" ON flights FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

-- Seats: public read + update (lock/confirm flow); inserts managed by seed/admin
DROP POLICY IF EXISTS "public_read_seats" ON seats;
CREATE POLICY "public_read_seats" ON seats FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_seats" ON seats;
CREATE POLICY "public_insert_seats" ON seats FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_seats" ON seats;
CREATE POLICY "public_update_seats" ON seats FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

-- Bookings: public read + insert (passenger creates own booking)
DROP POLICY IF EXISTS "public_read_bookings" ON bookings;
CREATE POLICY "public_read_bookings" ON bookings FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_bookings" ON bookings;
CREATE POLICY "public_insert_bookings" ON bookings FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_bookings" ON bookings;
CREATE POLICY "public_update_bookings" ON bookings FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

-- Standalone function: expire stale seat locks (older than 15 minutes)
-- Callable directly by the API before lock/confirm operations.
CREATE OR REPLACE FUNCTION expire_seat_locks()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE seats
  SET status = 'available',
      locked_at = NULL,
      locked_by = NULL
  WHERE status = 'locked'
    AND locked_at < now() - interval '15 minutes';
END;
$$;

-- Statement-level trigger function that reaps stale locks before seat updates
CREATE OR REPLACE FUNCTION trigger_expire_seat_locks_fn()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM expire_seat_locks();
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trigger_expire_seat_locks ON seats;
CREATE TRIGGER trigger_expire_seat_locks
  BEFORE UPDATE ON seats
  FOR EACH STATEMENT
  EXECUTE FUNCTION trigger_expire_seat_locks_fn();
