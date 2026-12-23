create table if not exists public.mp_business_identity_private (
 id smallint primary key default 1 check (id = 1),
 legal_name text not null default '',
 trade_name text not null default '',
 entity_type text not null default 'persona_natural' check (entity_type = 'persona_natural'),
 activity_type text not null default 'Actividad comercial de persona natural',
 public_visible boolean not null default false,
 meta_status text not null default 'pending' check (meta_status in ('pending','submitted','verified','rejected')),
 document_paths jsonb not null default '[]'::jsonb check (jsonb_typeof(document_paths) = 'array'),
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
create index if not exists mp_business_identity_private_updated_by_idx on public.mp_business_identity_private(updated_by) where updated_by is not null;
create table if not exists public.mp_business_identity_public (
 id smallint primary key default 1 check (id = 1),
 legal_name text not null, trade_name text not null, activity_type text not null,
 site_url text not null default 'https://megaprimeimportaciones.com',
 visible boolean not null default false, updated_at timestamptz not null default now()
);
alter table public.mp_business_identity_private enable row level security;
alter table public.mp_business_identity_public enable row level security;
revoke all on table public.mp_business_identity_private from public, anon, authenticated;
grant select, insert, update on table public.mp_business_identity_private to authenticated;
drop policy if exists mp_business_identity_private_owner_select on public.mp_business_identity_private;
create policy mp_business_identity_private_owner_select on public.mp_business_identity_private for select to authenticated using (exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_identity_private_owner_insert on public.mp_business_identity_private;
create policy mp_business_identity_private_owner_insert on public.mp_business_identity_private for insert to authenticated with check (id=1 and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_identity_private_owner_update on public.mp_business_identity_private;
create policy mp_business_identity_private_owner_update on public.mp_business_identity_private for update to authenticated using (exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner')) with check (id=1 and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
revoke all on table public.mp_business_identity_public from public, anon, authenticated;
grant select on table public.mp_business_identity_public to anon, authenticated;
grant insert, update on table public.mp_business_identity_public to authenticated;
drop policy if exists mp_business_identity_public_visible_read on public.mp_business_identity_public;
create policy mp_business_identity_public_visible_read on public.mp_business_identity_public for select to anon using (visible=true);
drop policy if exists mp_business_identity_public_member_read on public.mp_business_identity_public;
create policy mp_business_identity_public_member_read on public.mp_business_identity_public for select to authenticated using (visible=true or exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_identity_public_owner_insert on public.mp_business_identity_public;
create policy mp_business_identity_public_owner_insert on public.mp_business_identity_public for insert to authenticated with check (id=1 and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_identity_public_owner_update on public.mp_business_identity_public;
create policy mp_business_identity_public_owner_update on public.mp_business_identity_public for update to authenticated using (exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner')) with check (id=1 and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('business-verification-docs','business-verification-docs',false,10485760,array['application/pdf']) on conflict (id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['application/pdf'];
drop policy if exists mp_business_docs_owner_select on storage.objects;
create policy mp_business_docs_owner_select on storage.objects for select to authenticated using (bucket_id='business-verification-docs' and (storage.foldername(name))[1]=(select auth.uid())::text and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_docs_owner_insert on storage.objects;
create policy mp_business_docs_owner_insert on storage.objects for insert to authenticated with check (bucket_id='business-verification-docs' and (storage.foldername(name))[1]=(select auth.uid())::text and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_docs_owner_update on storage.objects;
create policy mp_business_docs_owner_update on storage.objects for update to authenticated using (bucket_id='business-verification-docs' and (storage.foldername(name))[1]=(select auth.uid())::text and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner')) with check (bucket_id='business-verification-docs' and (storage.foldername(name))[1]=(select auth.uid())::text and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
drop policy if exists mp_business_docs_owner_delete on storage.objects;
create policy mp_business_docs_owner_delete on storage.objects for delete to authenticated using (bucket_id='business-verification-docs' and (storage.foldername(name))[1]=(select auth.uid())::text and exists (select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner'));
create or replace function public.save_mp_business_identity(p_legal_name text,p_trade_name text,p_activity_type text,p_public_visible boolean,p_meta_status text,p_document_paths jsonb)
returns timestamptz language plpgsql security invoker set search_path=pg_catalog,public,auth as $function$
declare v_updated timestamptz;
begin
 if not exists(select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner') then raise insufficient_privilege using message='Solo el propietario puede administrar la identidad legal.'; end if;
 if coalesce(length(trim(p_legal_name)),0)=0 or coalesce(length(trim(p_trade_name)),0)=0 then raise check_violation using message='Completa el titular legal y el nombre comercial.'; end if;
 if p_meta_status not in ('pending','submitted','verified','rejected') then raise check_violation using message='Estado de verificación no válido.'; end if;
 if jsonb_typeof(coalesce(p_document_paths,'[]'::jsonb))<>'array' then raise check_violation using message='La lista de documentos no es válida.'; end if;
 insert into public.mp_business_identity_private(id,legal_name,trade_name,entity_type,activity_type,public_visible,meta_status,document_paths,updated_by,updated_at)
 values(1,trim(p_legal_name),trim(p_trade_name),'persona_natural',trim(p_activity_type),p_public_visible,p_meta_status,coalesce(p_document_paths,'[]'::jsonb),(select auth.uid()),now())
 on conflict(id) do update set legal_name=excluded.legal_name,trade_name=excluded.trade_name,entity_type='persona_natural',activity_type=excluded.activity_type,public_visible=excluded.public_visible,meta_status=excluded.meta_status,document_paths=excluded.document_paths,updated_by=excluded.updated_by,updated_at=now()
 returning updated_at into v_updated;
 insert into public.mp_business_identity_public(id,legal_name,trade_name,activity_type,site_url,visible,updated_at)
 values(1,trim(p_legal_name),trim(p_trade_name),trim(p_activity_type),'https://megaprimeimportaciones.com',p_public_visible,now())
 on conflict(id) do update set legal_name=excluded.legal_name,trade_name=excluded.trade_name,activity_type=excluded.activity_type,site_url=excluded.site_url,visible=excluded.visible,updated_at=now();
 return v_updated;
end;$function$;
revoke all on function public.save_mp_business_identity(text,text,text,boolean,text,jsonb) from public,anon;
grant execute on function public.save_mp_business_identity(text,text,text,boolean,text,jsonb) to authenticated;
