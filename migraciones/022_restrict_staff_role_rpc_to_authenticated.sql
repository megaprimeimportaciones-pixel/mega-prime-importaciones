-- Applied in production as 20261206014722_restrict_staff_role_rpc_to_authenticated.
-- The function is only meaningful for signed-in staff sessions.
REVOKE EXECUTE ON FUNCTION public.staff_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_role() TO authenticated;
