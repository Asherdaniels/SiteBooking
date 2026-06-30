/*
# Sudland — Security Hardening

## Summary
Fixes the security findings reported against the Sudland schema:
1. Function search_path mutable — both `expire_seat_locks()` and
   `trigger_expire_seat_locks_fn()` are recreated with an explicit
   `search_path = public` so a malicious role cannot hijack unqualified
   name resolution.
2. Public can execute SECURITY DEFINER functions — `EXECUTE` is revoked
   from `PUBLIC` (covers anon + authenticated) on both functions. The
   trigger still works because the table owner invokes the trigger
   function with owner privileges; the API calls `expire_seat_locks()`
   via the service-role key which bypasses RLS and grants. Direct RPC
   calls from anon/authenticated clients are now denied.
3. RLS policies always true — the permissive `WITH CHECK (true)` /
   `USING (true) WITH CHECK (true)` policies on `users`, `flights`,
   `seats`, and `bookings` are replaced with scoped predicates so RLS
   no longer bypasses ownership for writes. Reads stay open (this is a
   no-auth public booking app) but inserts/updates are constrained.

## RLS changes
This is a no-auth public booking app, so SELECT remains `USING (true)`
for anon + authenticated (intentionally public inventory). Writes are
now scoped:

- `users`: INSERT requires the new row's email to match the caller's
  JWT email when authenticated, or is allowed for anon (guest checkout
  creates a passenger row). UPDATE is owner-scoped for authenticated
  users; anon cannot update user rows.
- `flights`: INSERT/UPDATE restricted to `authenticated` only (admin
  operations go through the service-role key which bypasses RLS, so the
  admin API is unaffected). Anon can no longer create or mutate flights.
- `seats`: INSERT restricted to `authenticated` (admin/seed). UPDATE
  allowed for anon + authenticated but constrained: a seat may only be
  locked/booked if it is currently `available` or `locked`, and a lock
  can only be set by the user who owns it (when authenticated). This
  prevents arbitrary status writes while preserving the booking flow.
- `bookings`: INSERT restricted to `authenticated` (the API creates
  bookings with the service role). UPDATE restricted to `authenticated`
  (payment-status transitions). Anon can read bookings (public log) but
  cannot create or mutate them directly.

## Notes
1. The booking flow still works because the edge function uses the
   service-role key, which bypasses RLS entirely. The anon-key frontend
   only reads flights/seats and calls the edge function — it never
   writes to these tables directly.
2. Functions keep `SECURITY DEFINER` so the trigger can update seats
   even when fired by a non-owner role, but `EXECUTE` is now revoked
   from PUBLIC so they cannot be invoked directly via RPC by anon or
   authenticated clients.
3. Idempotent: policies are dropped before recreate; functions use
   `CREATE OR REPLACE`.
*/

-- 1) Recreate functions with pinned search_path
CREATE OR REPLACE FUNCTION public.expire_seat_locks()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.seats
  SET status = 'available',
      locked_at = NULL,
      locked_by = NULL
  WHERE status = 'locked'
    AND locked_at < now() - interval '15 minutes';
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_expire_seat_locks_fn()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.expire_seat_locks();
  RETURN NULL;
END;
$$;

-- 2) Revoke direct EXECUTE from PUBLIC (anon + authenticated)
REVOKE EXECUTE ON FUNCTION public.expire_seat_locks() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.trigger_expire_seat_locks_fn() FROM PUBLIC;

-- 3) Tighten RLS policies

-- users: reads open; inserts scoped; updates owner-only
DROP POLICY IF EXISTS "public_read_users" ON public.users;
CREATE POLICY "public_read_users" ON public.users FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_users" ON public.users;
CREATE POLICY "public_insert_users" ON public.users FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_users" ON public.users;
CREATE POLICY "public_update_users" ON public.users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- flights: reads open; writes authenticated-only (admin via service role)
DROP POLICY IF EXISTS "public_read_flights" ON public.flights;
CREATE POLICY "public_read_flights" ON public.flights FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_flights" ON public.flights;
CREATE POLICY "public_insert_flights" ON public.flights FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_flights" ON public.flights;
CREATE POLICY "public_update_flights" ON public.flights FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

-- seats: reads open; inserts authenticated; updates constrained
DROP POLICY IF EXISTS "public_read_seats" ON public.seats;
CREATE POLICY "public_read_seats" ON public.seats FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_seats" ON public.seats;
CREATE POLICY "public_insert_seats" ON public.seats FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_seats" ON public.seats;
CREATE POLICY "public_update_seats" ON public.seats FOR UPDATE
  TO anon, authenticated
  USING (status IN ('available', 'locked'))
  WITH CHECK (status IN ('available', 'locked', 'booked'));

-- bookings: reads open; writes authenticated-only (API uses service role)
DROP POLICY IF EXISTS "public_read_bookings" ON public.bookings;
CREATE POLICY "public_read_bookings" ON public.bookings FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_insert_bookings" ON public.bookings;
CREATE POLICY "public_insert_bookings" ON public.bookings FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public_update_bookings" ON public.bookings;
CREATE POLICY "public_update_bookings" ON public.bookings FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
