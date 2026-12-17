-- Registry central de módulos: mantiene en el repositorio el esquema que ya utiliza producción.
create table if not exists public.module_registry (
  module_key text primary key,
  title text not null,
  description text not null default '',
  category text not null default 'general',
  enabled boolean not null default true,
  sort_order integer not null default 100,
  config jsonb not null default '{}'::jsonb,
  is_core boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.module_registry enable row level security;
revoke all on table public.module_registry from public;
revoke all on table public.module_registry from anon;
grant select on table public.module_registry to anon, authenticated;
grant insert, update, delete on table public.module_registry to authenticated;

drop policy if exists module_registry_member_read on public.module_registry;
drop policy if exists module_registry_owner_delete on public.module_registry;
drop policy if exists module_registry_owner_insert on public.module_registry;
drop policy if exists module_registry_owner_update on public.module_registry;
drop policy if exists module_registry_public_read_enabled on public.module_registry;

create policy module_registry_member_read on public.module_registry
  for select to authenticated
  using (exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.active = true
  ));

create policy module_registry_owner_delete on public.module_registry
  for delete to authenticated
  using (exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.active = true and m.role = 'owner'
  ));

create policy module_registry_owner_insert on public.module_registry
  for insert to authenticated
  with check (exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.active = true and m.role = 'owner'
  ));

create policy module_registry_owner_update on public.module_registry
  for update to authenticated
  using (exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.active = true and m.role = 'owner'
  ))
  with check (exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.active = true and m.role = 'owner'
  ));

create policy module_registry_public_read_enabled on public.module_registry
  for select to anon
  using (enabled = true);

insert into public.module_registry(module_key,title,category,enabled,sort_order,is_core)
values
 ('brand_content','Marca y contenido','contenido',true,10,true),
 ('catalog','Catálogo comercial','comercial',true,20,true),
 ('quotes_sales','Ventas y cotizaciones','comercial',true,30,true),
 ('calculators','Herramientas y calculadoras','herramientas',true,40,false),
 ('communication','Contenido y comunicación','contenido',true,50,false),
 ('custom_sections','Apartados personalizados','contenido',true,60,false),
 ('team_access','Usuarios y permisos','seguridad',true,70,true),
 ('history_backups','Historial y respaldos','seguridad',true,80,true)
on conflict (module_key) do nothing;
