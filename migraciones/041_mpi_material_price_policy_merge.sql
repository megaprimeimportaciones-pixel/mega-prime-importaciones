-- PGlite regression mirror for 20261217220000_mpi_material_price_policy_merge.sql.
create table if not exists public.mpi_material_prices (
  code text primary key check (code ~ '^MPI[0-9]{5,9}$'),
  price numeric(12,2) not null default 0 check (price >= 0 and price <= 1000000),
  unit text not null default 'unidad' check (unit in ('unidad','metro_lineal','metro_cuadrado','caja','cartucho','barra','tira')),
  public_visible boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.mpi_material_price_settings (
  id smallint primary key default 1 check (id=1),
  show_prices boolean not null default false,
  vat_rate numeric(5,2) not null default 15 check (vat_rate >= 0 and vat_rate <= 100),
  updated_at timestamptz not null default now()
);
insert into public.mpi_material_price_settings(id,show_prices,vat_rate) values (1,false,15) on conflict (id) do nothing;
alter table public.mpi_material_prices enable row level security;
alter table public.mpi_material_price_settings enable row level security;
revoke all on public.mpi_material_prices from anon, authenticated;
revoke all on public.mpi_material_price_settings from anon, authenticated;
grant select on public.mpi_material_prices to anon, authenticated;
grant select,insert,update,delete on public.mpi_material_prices to authenticated;
grant select on public.mpi_material_price_settings to anon, authenticated;
grant select,insert,update on public.mpi_material_price_settings to authenticated;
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

drop policy if exists mpi_prices_owner_all on public.mpi_material_prices;
drop policy if exists mpi_prices_owner_insert on public.mpi_material_prices;
drop policy if exists mpi_prices_owner_update on public.mpi_material_prices;
drop policy if exists mpi_prices_owner_delete on public.mpi_material_prices;
drop policy if exists mpi_prices_public_read on public.mpi_material_prices;
drop policy if exists mpi_prices_authenticated_read on public.mpi_material_prices;
create policy mpi_prices_public_read on public.mpi_material_prices
for select to anon using (
  public_visible = true
  and exists (select 1 from public.mpi_material_price_settings s where s.id=1 and s.show_prices=true)
);
create policy mpi_prices_authenticated_read on public.mpi_material_prices
for select to authenticated using (
  (
    public_visible = true
    and exists (select 1 from public.mpi_material_price_settings s where s.id=1 and s.show_prices=true)
  )
  or private.mpi_material_prices_owner_access()
);
create policy mpi_prices_owner_insert on public.mpi_material_prices for insert to authenticated with check(public.can_manage('manage_visibility'));
create policy mpi_prices_owner_update on public.mpi_material_prices for update to authenticated using(public.can_manage('manage_visibility')) with check(public.can_manage('manage_visibility'));
create policy mpi_prices_owner_delete on public.mpi_material_prices for delete to authenticated using(public.can_manage('manage_visibility'));
drop policy if exists mpi_price_settings_owner_all on public.mpi_material_price_settings;
drop policy if exists mpi_price_settings_owner_insert on public.mpi_material_price_settings;
drop policy if exists mpi_price_settings_owner_update on public.mpi_material_price_settings;
drop policy if exists mpi_price_settings_public_read on public.mpi_material_price_settings;
drop policy if exists mpi_price_settings_authenticated_read on public.mpi_material_price_settings;
create policy mpi_price_settings_public_read on public.mpi_material_price_settings
for select to anon using (show_prices=true);
create policy mpi_price_settings_authenticated_read on public.mpi_material_price_settings
for select to authenticated using (show_prices=true or private.mpi_material_prices_owner_access());
create policy mpi_price_settings_owner_insert on public.mpi_material_price_settings for insert to authenticated with check(public.can_manage('manage_visibility'));
create policy mpi_price_settings_owner_update on public.mpi_material_price_settings for update to authenticated using(public.can_manage('manage_visibility')) with check(public.can_manage('manage_visibility'));

drop function if exists public.mpi_material_prices_owner_access();
