-- Move the material-price RLS owner check into a non-exposed schema.
-- The boolean helper exposes no user or price data and is only used by table policies.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.mpi_material_prices_owner_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(public.can_manage('manage_visibility'), false);
$function$;
revoke all on function private.mpi_material_prices_owner_access() from public;
grant execute on function private.mpi_material_prices_owner_access() to anon, authenticated;

drop policy if exists mpi_prices_authenticated_read on public.mpi_material_prices;
create policy mpi_prices_authenticated_read on public.mpi_material_prices
for select to authenticated using (
  (
    public_visible = true
    and exists (select 1 from public.mpi_material_price_settings s where s.id=1 and s.show_prices=true)
  )
  or private.mpi_material_prices_owner_access()
);

drop policy if exists mpi_price_settings_authenticated_read on public.mpi_material_price_settings;
create policy mpi_price_settings_authenticated_read on public.mpi_material_price_settings
for select to authenticated using (
  show_prices=true or private.mpi_material_prices_owner_access()
);

drop function if exists public.mpi_material_prices_owner_access();
