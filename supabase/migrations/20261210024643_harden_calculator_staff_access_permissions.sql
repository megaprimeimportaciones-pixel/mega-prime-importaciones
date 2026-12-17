-- Limit the Premium calculator's RLS helper to authenticated staff.
-- Keep SECURITY INVOKER: policies run as the signed-in caller and staff_role()
-- performs the role lookup through its own hardened implementation.
create or replace function public.calculator_staff_access()
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select coalesce(public.staff_role() in ('owner','editor'), false);
$$;

revoke all on function public.calculator_staff_access() from public, anon;
grant execute on function public.calculator_staff_access() to authenticated;
