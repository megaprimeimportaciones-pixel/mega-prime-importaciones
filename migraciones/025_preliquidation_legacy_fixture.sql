-- Esquema heredado mínimo para reproducir en PGlite la secuencia de transición
-- de la antigua calculadora de preliquidación. La migración 038 lo retira.
create table if not exists public.preliquidation_scenarios (
 id uuid primary key default gen_random_uuid(),
 user_id uuid,
 scenario jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.tariff_entries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid,
 tariff_code text not null default '',
 entry jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table if not exists public.china_fta_catalog_manifest (
 id integer primary key default 1,
 manifest jsonb not null default '{}'::jsonb
);
create table if not exists public.china_fta_tariff_reference (
 tariff_code text primary key,
 description text not null default '',
 category_code text not null default '',
 base_rate_raw text not null default '',
 base_rate numeric,
 annual_schedule_raw text[] not null default array[]::text[],
 annual_rates numeric[]
);
alter table public.preliquidation_scenarios enable row level security;
alter table public.tariff_entries enable row level security;
alter table public.china_fta_catalog_manifest enable row level security;
alter table public.china_fta_tariff_reference enable row level security;

create or replace function public.preliquidation_access()
returns boolean language sql stable security definer
set search_path=pg_catalog,public
as $$ select coalesce(public.staff_role() in ('owner','editor'),false); $$;
revoke all on function public.preliquidation_access() from public,anon;
grant execute on function public.preliquidation_access() to authenticated;
