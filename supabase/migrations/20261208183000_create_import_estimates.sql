-- New isolated estimator: import estimates and local purchases.
create table if not exists public.import_estimates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null default 'Nueva estimación' check (length(name) between 1 and 180),
  kind text not null check (kind in ('importacion','compra_local')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object'),
  totals jsonb not null default '{}'::jsonb check (jsonb_typeof(totals)='object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists import_estimates_user_updated_idx on public.import_estimates(user_id, updated_at desc);
alter table public.import_estimates enable row level security;
drop policy if exists import_estimates_select_own on public.import_estimates;
create policy import_estimates_select_own on public.import_estimates for select to authenticated
using (user_id = (select auth.uid()) and coalesce(public.staff_role() in ('owner','editor'), false));
drop policy if exists import_estimates_insert_own on public.import_estimates;
create policy import_estimates_insert_own on public.import_estimates for insert to authenticated
with check (user_id = (select auth.uid()) and coalesce(public.staff_role() in ('owner','editor'), false));
drop policy if exists import_estimates_update_own on public.import_estimates;
create policy import_estimates_update_own on public.import_estimates for update to authenticated
using (user_id = (select auth.uid()) and coalesce(public.staff_role() in ('owner','editor'), false))
with check (user_id = (select auth.uid()) and coalesce(public.staff_role() in ('owner','editor'), false));
drop policy if exists import_estimates_delete_own on public.import_estimates;
create policy import_estimates_delete_own on public.import_estimates for delete to authenticated
using (user_id = (select auth.uid()) and coalesce(public.staff_role() in ('owner','editor'), false));
create or replace function public.set_import_estimates_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists import_estimates_updated_at on public.import_estimates;
create trigger import_estimates_updated_at before update on public.import_estimates
for each row execute function public.set_import_estimates_updated_at();
