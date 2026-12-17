-- Parámetros operativos configurables por el propietario de la Calculadora Premium.
-- Helper independiente del esquema heredado de preliquidación.
create or replace function public.calculator_staff_access()
returns boolean language sql stable security definer
set search_path=pg_catalog,public
as $$ select coalesce(public.staff_role() in ('owner','editor'),false); $$;
grant execute on function public.calculator_staff_access() to authenticated;

create table if not exists public.calculator_settings (
 id integer primary key default 1 check (id=1),
 settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings)='object'),
 revision integer not null default 1 check (revision>0),
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id)
);
alter table public.calculator_settings enable row level security;
revoke all on public.calculator_settings from anon;
grant select,insert,update on public.calculator_settings to authenticated;
drop policy if exists calculator_settings_read_staff on public.calculator_settings;
create policy calculator_settings_read_staff on public.calculator_settings
 for select to authenticated using ((select public.calculator_staff_access()));
drop policy if exists calculator_settings_owner_insert on public.calculator_settings;
create policy calculator_settings_owner_insert on public.calculator_settings
 for insert to authenticated with check ((select public.staff_role())='owner' and updated_by=auth.uid());
drop policy if exists calculator_settings_owner_update on public.calculator_settings;
create policy calculator_settings_owner_update on public.calculator_settings
 for update to authenticated using ((select public.staff_role())='owner')
 with check ((select public.staff_role())='owner' and updated_by=auth.uid());
insert into public.calculator_settings(id,settings)
values (1,'{"default_vat_rate":15,"sale_vat_rate":15,"logistics_vat_rate":15,"fodinfa_rate":0.5,"margins":{"wholesale":15,"occasional":25,"retail":35},"default_proration":"fob","pricing_method":"margin","vat_credit_default":true,"include_special_in_vat_base":false,"formula_version":"v1"}'::jsonb)
on conflict(id) do nothing;
