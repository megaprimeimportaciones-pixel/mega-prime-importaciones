
create table if not exists public.preliquidation_settings (
  id smallint primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.preliquidation_settings enable row level security;

drop policy if exists preliquidation_settings_read on public.preliquidation_settings;
create policy preliquidation_settings_read
on public.preliquidation_settings for select to authenticated
using (public.preliquidation_access());

drop policy if exists preliquidation_settings_owner_insert on public.preliquidation_settings;
create policy preliquidation_settings_owner_insert
on public.preliquidation_settings for insert to authenticated
with check (public.preliquidation_owner_access() and updated_by = (select auth.uid()));

drop policy if exists preliquidation_settings_owner_update on public.preliquidation_settings;
create policy preliquidation_settings_owner_update
on public.preliquidation_settings for update to authenticated
using (public.preliquidation_owner_access())
with check (public.preliquidation_owner_access() and updated_by = (select auth.uid()));

insert into public.preliquidation_settings (id, config)
values (1, '{
  "iva": 15,
  "fodinfa": 0.5,
  "specialRate": 0,
  "saleVatRate": 15,
  "marginMethod": "margin",
  "defaultWholesale": 15,
  "defaultOccasional": 25,
  "defaultRetail": 35,
  "insuranceRate": 1,
  "freightBasis": "fob",
  "insuranceBasis": "fob",
  "localBasis": "fob",
  "importVatRecoverable": "no"
}'::jsonb)
on conflict (id) do nothing;
