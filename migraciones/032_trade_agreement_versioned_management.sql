-- Versioned, private and owner-approved trade agreement catalogs.
create table if not exists public.trade_agreements (
 id uuid primary key default gen_random_uuid(),
 agreement_code text not null unique,
 title text not null,
 origin_country text not null,
 destination_country text not null default 'EC',
 description text not null default '',
 active_version_id uuid,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 created_by uuid references auth.users(id)
);
create table if not exists public.trade_agreement_versions (
 id uuid primary key default gen_random_uuid(),
 agreement_id uuid not null references public.trade_agreements(id) on delete cascade,
 version_no integer not null check(version_no>0),
 status text not null default 'draft' check(status in ('draft','published','superseded','rejected')),
 source_file text not null,
 source_sha256 text not null,
 source_storage_path text,
 source_url text not null default '',
 effective_from date not null,
 effective_to date not null,
 loaded_at timestamptz not null default now(),
 total_rows integer not null default 0 check(total_rows>=0),
 valid_rows integer not null default 0 check(valid_rows>=0),
 invalid_rows integer not null default 0 check(invalid_rows>=0),
 source_verified boolean not null default false,
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 published_by uuid references auth.users(id),
 published_at timestamptz,
 change_summary jsonb not null default '{}'::jsonb,
 notes text not null default '',
 created_by uuid references auth.users(id),
 unique(agreement_id,version_no),
 check(effective_to>=effective_from),
 check(valid_rows+invalid_rows<=total_rows)
);
alter table public.trade_agreements drop constraint if exists trade_agreements_active_version_id_fkey;
alter table public.trade_agreements add constraint trade_agreements_active_version_id_fkey foreign key(active_version_id) references public.trade_agreement_versions(id) on delete set null;
create table if not exists public.trade_agreement_rates (
 id uuid primary key default gen_random_uuid(),
 version_id uuid not null references public.trade_agreement_versions(id) on delete cascade,
 tariff_code text not null check(tariff_code ~ '^[0-9]{10}$'),
 description text not null default '',
 category_code text not null default '',
 base_rate_raw text not null default '',
 base_rate numeric,
 annual_schedule_raw text[] not null default array[]::text[],
 annual_rates numeric[],
 row_status text not null default 'valid' check(row_status in ('valid','invalid')),
 validation_message text not null default '',
 created_at timestamptz not null default now(),
 unique(version_id,tariff_code)
);
create index if not exists trade_agreement_rates_lookup_idx on public.trade_agreement_rates(version_id,tariff_code);
create index if not exists trade_agreement_versions_status_idx on public.trade_agreement_versions(agreement_id,status,version_no desc);
alter table public.trade_agreements enable row level security;
alter table public.trade_agreement_versions enable row level security;
alter table public.trade_agreement_rates enable row level security;
revoke all on public.trade_agreements,public.trade_agreement_versions,public.trade_agreement_rates from anon;
grant select,insert,update,delete on public.trade_agreements,public.trade_agreement_versions,public.trade_agreement_rates to authenticated;
drop policy if exists trade_agreements_read_active on public.trade_agreements;
create policy trade_agreements_read_active on public.trade_agreements for select to authenticated using ((select public.preliquidation_access()) and active_version_id is not null);
drop policy if exists trade_agreements_owner_all on public.trade_agreements;
create policy trade_agreements_owner_all on public.trade_agreements for all to authenticated using ((select public.staff_role())='owner') with check ((select public.staff_role())='owner');
drop policy if exists trade_versions_read_published on public.trade_agreement_versions;
create policy trade_versions_read_published on public.trade_agreement_versions for select to authenticated using ((select public.preliquidation_access()) and status='published');
drop policy if exists trade_versions_owner_read on public.trade_agreement_versions;
create policy trade_versions_owner_read on public.trade_agreement_versions for select to authenticated using ((select public.staff_role())='owner');
drop policy if exists trade_versions_owner_insert_draft on public.trade_agreement_versions;
create policy trade_versions_owner_insert_draft on public.trade_agreement_versions for insert to authenticated with check ((select public.staff_role())='owner' and status='draft' and created_by=auth.uid());
drop policy if exists trade_versions_owner_update_draft on public.trade_agreement_versions;
create policy trade_versions_owner_update_draft on public.trade_agreement_versions for update to authenticated using ((select public.staff_role())='owner' and status='draft') with check ((select public.staff_role())='owner' and status='draft');
drop policy if exists trade_versions_owner_delete_draft on public.trade_agreement_versions;
create policy trade_versions_owner_delete_draft on public.trade_agreement_versions for delete to authenticated using ((select public.staff_role())='owner' and status='draft');
drop policy if exists trade_rates_read_active on public.trade_agreement_rates;
create policy trade_rates_read_active on public.trade_agreement_rates for select to authenticated using ((select public.preliquidation_access()) and exists(select 1 from public.trade_agreement_versions v join public.trade_agreements a on a.id=v.agreement_id where v.id=version_id and v.status='published' and a.active_version_id=v.id));
drop policy if exists trade_rates_owner_read on public.trade_agreement_rates;
create policy trade_rates_owner_read on public.trade_agreement_rates for select to authenticated using ((select public.staff_role())='owner');
drop policy if exists trade_rates_owner_insert_draft on public.trade_agreement_rates;
create policy trade_rates_owner_insert_draft on public.trade_agreement_rates for insert to authenticated with check ((select public.staff_role())='owner' and exists(select 1 from public.trade_agreement_versions v where v.id=version_id and v.status='draft'));
drop policy if exists trade_rates_owner_update_draft on public.trade_agreement_rates;
create policy trade_rates_owner_update_draft on public.trade_agreement_rates for update to authenticated using ((select public.staff_role())='owner' and exists(select 1 from public.trade_agreement_versions v where v.id=version_id and v.status='draft')) with check ((select public.staff_role())='owner' and exists(select 1 from public.trade_agreement_versions v where v.id=version_id and v.status='draft'));
drop policy if exists trade_rates_owner_delete_draft on public.trade_agreement_rates;
create policy trade_rates_owner_delete_draft on public.trade_agreement_rates for delete to authenticated using ((select public.staff_role())='owner' and exists(select 1 from public.trade_agreement_versions v where v.id=version_id and v.status='draft'));
create or replace function public.publish_trade_agreement_version(p_version_id uuid,p_confirm_official_source boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.trade_agreement_versions%rowtype; previous_id uuid;
begin
 if auth.uid() is null or public.staff_role()<>'owner' then raise exception 'Solo el propietario puede publicar acuerdos comerciales.'; end if;
 if p_confirm_official_source is distinct from true then raise exception 'Confirma que verificaste el archivo y la fuente oficial.'; end if;
 select * into v from public.trade_agreement_versions where id=p_version_id for update;
 if not found then raise exception 'No existe esa versión.'; end if;
 if v.status<>'draft' then raise exception 'Solo se puede publicar una versión en borrador.'; end if;
 if v.total_rows=0 or v.valid_rows<>v.total_rows or v.invalid_rows<>0 then raise exception 'La versión contiene filas vacías o inválidas.'; end if;
 if not exists(select 1 from public.trade_agreement_rates where version_id=v.id) then raise exception 'La versión no contiene subpartidas.'; end if;
 select active_version_id into previous_id from public.trade_agreements where id=v.agreement_id for update;
 if previous_id is not null then update public.trade_agreement_versions set status='superseded' where id=previous_id and status='published'; end if;
 update public.trade_agreement_versions set status='published',source_verified=true,reviewed_by=auth.uid(),reviewed_at=now(),published_by=auth.uid(),published_at=now() where id=v.id;
 update public.trade_agreements set active_version_id=v.id,updated_at=now() where id=v.agreement_id;
 return jsonb_build_object('ok',true,'version_id',v.id,'previous_version_id',previous_id,'published_at',now());
end; $$;
revoke all on function public.publish_trade_agreement_version(uuid,boolean) from public,anon;
grant execute on function public.publish_trade_agreement_version(uuid,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('trade-agreements','trade-agreements',false,26214400,array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','text/csv','application/csv','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=26214400,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists trade_agreements_storage_owner_select on storage.objects;
create policy trade_agreements_storage_owner_select on storage.objects for select to authenticated using(bucket_id='trade-agreements' and (select public.staff_role())='owner');
drop policy if exists trade_agreements_storage_owner_insert on storage.objects;
create policy trade_agreements_storage_owner_insert on storage.objects for insert to authenticated with check(bucket_id='trade-agreements' and (select public.staff_role())='owner' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists trade_agreements_storage_owner_update on storage.objects;
create policy trade_agreements_storage_owner_update on storage.objects for update to authenticated using(bucket_id='trade-agreements' and (select public.staff_role())='owner') with check(bucket_id='trade-agreements' and (select public.staff_role())='owner');
drop policy if exists trade_agreements_storage_owner_delete on storage.objects;
create policy trade_agreements_storage_owner_delete on storage.objects for delete to authenticated using(bucket_id='trade-agreements' and (select public.staff_role())='owner');
insert into public.trade_agreements(agreement_code,title,origin_country,destination_country,description)
values('EC-CHINA','Tratado de Libre Comercio Ecuador–China','CN','EC','Cronograma de desgravación Ecuador–China. Los registros existentes están pendientes de validación oficial.')
on conflict(agreement_code) do nothing;
do $$ declare a uuid; v uuid; cnt integer;
begin
 select id into a from public.trade_agreements where agreement_code='EC-CHINA';
 if not exists(select 1 from public.trade_agreement_versions where agreement_id=a) then
  select count(*) into cnt from public.china_fta_tariff_reference;
  insert into public.trade_agreement_versions(agreement_id,version_no,status,source_file,source_sha256,source_url,effective_from,effective_to,total_rows,valid_rows,invalid_rows,source_verified,notes)
  values(a,1,'draft','TARIFF-ECUADOR-SPANISH.xlsx','a34f69adf67c443a867e76dc5624ebd43863c5bdd031ad47b0891cafaf131f6a','https://www.produccion.gob.ec/cronogramas-de-desgravacion/','2024-05-01','2044-04-30',cnt,cnt,0,false,'Migración de 8.260 registros existentes pendientes de validación oficial.')
  returning id into v;
  insert into public.trade_agreement_rates(version_id,tariff_code,description,category_code,base_rate_raw,base_rate,annual_schedule_raw,annual_rates,row_status,validation_message)
  select v,tariff_code,description,category_code,base_rate_raw,base_rate,annual_schedule_raw,annual_rates,'valid','Estructura importada; pendiente de revisión oficial.'
  from public.china_fta_tariff_reference;
 end if;
end $$;