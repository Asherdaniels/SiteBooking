/*
# Sudland — Revoke direct function EXECUTE from anon/authenticated

## Summary
The previous hardening revoked EXECUTE from PUBLIC, but Supabase
pre-grants EXECUTE to the `anon` and `authenticated` roles explicitly
on every function. Those explicit grants persisted, so anon/authenticated
clients could still invoke the SECURITY DEFINER functions via RPC. This
migration revokes EXECUTE from `anon` and `authenticated` directly on
both `expire_seat_locks()` and `trigger_expire_seat_locks_fn()`, while
leaving `service_role` and `postgres` execute intact (the booking API
uses the service-role key).

## Notes
1. The seat-lock trigger still fires because triggers execute with the
   table owner's privileges, not the calling role's.
2. The edge function calls `expire_seat_locks()` via the service-role
   key, which retains EXECUTE.
3. Idempotent: REVOKE is safe to repeat.
*/

REVOKE EXECUTE ON FUNCTION public.expire_seat_locks() FROM anon;
REVOKE EXECUTE ON FUNCTION public.expire_seat_locks() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.trigger_expire_seat_locks_fn() FROM anon;
REVOKE EXECUTE ON FUNCTION public.trigger_expire_seat_locks_fn() FROM authenticated;
