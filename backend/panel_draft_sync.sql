-- Un registro privado por cuenta, rol y apartado, sin copias históricas.
-- Un token de edición evita que un equipo atrasado reemplace un cambio reciente.
create table private.panel_drafts(
 account uuid not null references public.members(id) on delete cascade,
 role_name text not null,
 scope text not null,
 token uuid not null,
 payload jsonb,
 files jsonb not null default '[]',
 updated_at timestamptz not null default now(),
 primary key(account,role_name,scope),
 check (payload is null or jsonb_typeof(payload)='object'),
 check (jsonb_typeof(files)='array')
);
-- La reserva sobrevive a la baja de la cuenta hasta retirar su objeto por API.
create table private.panel_draft_files(
 account uuid not null, digest text not null check (digest ~ '^[a-f0-9]{64}$'),
 bytes integer not null check (bytes between 1 and 20971520),
 scope text not null, role_name text not null, lease_until timestamptz not null,
 deleting_at timestamptz, primary key(account,digest)
);
alter table private.panel_drafts enable row level security;
alter table private.panel_draft_files enable row level security;
revoke all on private.panel_drafts,private.panel_draft_files from public,anon,authenticated,service_role;
grant usage on schema private to authenticated,service_role;

create function private.panel_draft_allowed(p_scope text)
returns boolean language sql stable security invoker set search_path = '' as $$
 select case
  when p_scope in ('content','catalog','content-files','contact','social','location','seo','company','content-view')
   then public.can_manage('edit_content')
  when p_scope='chatbot' then public.can_manage('manage_chatbot')
  when p_scope='notes' then public.can_manage('manage_inbox')
  when p_scope='posts' then public.can_manage('manage_posts')
  when p_scope='videos' then public.can_manage('manage_videos')
  when p_scope in ('materials','visibility','campaign','list','trade') then public.staff_role()='owner'
  when p_scope='section-view' then public.staff_role() is not null
  else false end is true
$$;
revoke all on function private.panel_draft_allowed(text) from public,anon,authenticated;

-- La tabla está fuera de la API. El propietario de la función comprueba la
-- sesión activa y los permisos actuales incluso si el token JWT no ha caducado.
create function private.panel_draft_action(p_action text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid uuid:=auth.uid(); staff text:=public.staff_role(); sc text; h text; n int;
 total bigint; personal bigint; bytes_used bigint; rec jsonb; item jsonb;
 previous uuid; wanted uuid; next_token uuid; conflicts text[]:='{}'; seen text[]:='{}';
 result jsonb; already boolean;
begin
 if uid is null or staff not in ('owner','editor') or staff is null then
  raise exception 'Sesión sin autorización' using errcode='42501';
 end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>3000000 then
  raise exception 'El envío supera el límite de borradores.';
 end if;
 if p_action='read' then
  select coalesce(jsonb_agg(jsonb_build_object('scope',d.scope,'token',d.token,'empty',d.payload is null,
    'expires',d.updated_at+interval '30 days') ||
    case when p_payload->>'summary'='true' or p_payload->'known'->>d.scope=d.token::text then '{}'::jsonb
     else jsonb_build_object('data',d.payload,'files',d.files) end),'[]'::jsonb)
   into result from private.panel_drafts d
   where d.account=uid and d.role_name=staff and private.panel_draft_allowed(d.scope);
  return jsonb_build_object('rows',result);
 end if;

 perform pg_advisory_xact_lock(942022);
 if p_action='reserve' then
  sc:=p_payload->>'scope';h:=p_payload->>'hash';n:=(p_payload->>'size')::int;
  if sc is null or sc not in ('posts','videos','trade','catalog','content-files')
   or not private.panel_draft_allowed(sc) or not public.can_manage('upload_media') then
   raise exception 'Sin permiso para adjuntar archivos' using errcode='42501';
  end if;
  if h is null or h !~ '^[a-f0-9]{64}$' or n is null or n not between 1 and 20971520 then
   raise exception 'Adjunto no válido o mayor a 20 MB.';
  end if;
  if exists(select 1 from private.panel_draft_files f where f.account=uid and f.digest=h
      and (f.deleting_at is not null or f.bytes<>n)) then
   raise exception 'Archivo en limpieza. Vuelve a sincronizar en unos minutos.';
  end if;
  select exists(select 1 from storage.objects o where o.bucket_id='panel-drafts'
    and o.name=uid::text||'/'||h and (o.metadata->>'size')::bigint=n) into already;
  if not exists(select 1 from private.panel_draft_files f where f.account=uid and f.digest=h) then
   select coalesce(sum(f.bytes),0),coalesce(sum(f.bytes) filter(where f.account=uid),0)
    into total,personal from private.panel_draft_files f;
   if total+n>94371840 or personal+n>41943040 or (select count(*) from private.panel_draft_files)>499 then
    raise exception 'Límite temporal de adjuntos alcanzado. El archivo sigue en este dispositivo.';
   end if;
   select coalesce(sum(coalesce((o.metadata->>'size')::bigint,0)),0) into bytes_used
    from storage.objects o where o.bucket_id<>'panel-drafts';
   if bytes_used+total+n>850000000 then raise exception 'Poco espacio disponible para archivos temporales.'; end if;
  end if;
  insert into private.panel_draft_files(account,digest,bytes,scope,role_name,lease_until)
   values(uid,h,n,sc,staff,now()+interval '1 hour')
   on conflict (account,digest) do update set scope=excluded.scope,role_name=excluded.role_name,
      lease_until=excluded.lease_until;
  return jsonb_build_object('exists',already);
 end if;
 if p_action is distinct from 'write' or jsonb_typeof(p_payload->'changes') is distinct from 'array'
    or jsonb_array_length(p_payload->'changes') not between 1 and 24 then
  raise exception 'Solicitud de borrador no válida.';
 end if;
 -- Validar el lote entero antes de escribir. Repetir el mismo envío es seguro.
 for rec in select value from jsonb_array_elements(p_payload->'changes') loop
  sc:=rec->>'scope';wanted:=(rec->>'base')::uuid;next_token:=(rec->>'token')::uuid;
  if not private.panel_draft_allowed(sc) then raise exception 'Sin permiso de edición' using errcode='42501';end if;
  if sc=any(seen) or next_token is null or wanted=next_token or not (rec ? 'base')
    or jsonb_typeof(rec->'files') is distinct from 'array' or jsonb_array_length(rec->'files')>100
    or not (rec ? 'data') or jsonb_typeof(rec->'data') not in ('object','null') or
    octet_length((rec->'data')::text)>2000000 or octet_length((rec->'files')::text)>150000 then
   raise exception 'Revisa el tamaño y el formato del borrador.';
  end if;
  seen:=array_append(seen,sc);
  select d.token into previous from private.panel_drafts d where d.account=uid and d.role_name=staff and d.scope=sc;
  if previous=next_token then
   if exists(select 1 from private.panel_drafts d where d.account=uid and d.role_name=staff and d.scope=sc
     and (d.payload is distinct from nullif(rec->'data','null'::jsonb) or d.files<>rec->'files')) then
    conflicts:=array_append(conflicts,sc);
   end if;
   continue;
  end if;
  if previous is distinct from wanted then conflicts:=array_append(conflicts,sc);continue;end if;
  for item in select value from jsonb_array_elements(rec->'files') loop
   h:=item->>'hash';
   if sc not in ('posts','videos','trade','catalog','content-files') or rec->'data'='null'::jsonb
      or not public.can_manage('upload_media') or nullif(item->>'id','') is null or h is null
      or not exists(select 1 from private.panel_draft_files f join storage.objects o
        on o.bucket_id='panel-drafts' and o.name=f.account::text||'/'||f.digest
        where f.account=uid and f.digest=h and f.deleting_at is null
        and f.bytes=(item->>'size')::int and f.bytes=(o.metadata->>'size')::bigint)
    then raise exception 'Falta confirmar un archivo del borrador.';end if;
  end loop;
 end loop;
 if cardinality(conflicts)>0 then return jsonb_build_object('conflicts',conflicts);end if;
 for rec in select value from jsonb_array_elements(p_payload->'changes') loop
  insert into private.panel_drafts(account,role_name,scope,token,payload,files,updated_at)
   values(uid,staff,rec->>'scope',(rec->>'token')::uuid,nullif(rec->'data','null'::jsonb),rec->'files',now())
   on conflict(account,role_name,scope) do update set token=excluded.token,payload=excluded.payload,
    files=excluded.files,updated_at=excluded.updated_at where private.panel_drafts.token<>excluded.token;
 end loop;
 if exists(select from jsonb_array_elements(p_payload->'changes') t where t->'data'<>'null'::jsonb) then
  select coalesce(sum(octet_length(d.payload::text)+octet_length(d.files::text)),0),
    coalesce(sum(octet_length(d.payload::text)+octet_length(d.files::text)) filter(where d.account=uid),0)
   into total,personal from private.panel_drafts d where d.payload is not null;
  if personal>2500000 or total>8000000 or pg_database_size(current_database())>440000000 then
   raise exception 'Límite de borradores alcanzado. Los cambios siguen en este dispositivo.';
  end if;
 end if;
 return jsonb_build_object('ok',true);
end
$$;
revoke all on function private.panel_draft_action(text,jsonb) from public,anon,authenticated;
grant execute on function private.panel_draft_action(text,jsonb) to authenticated;
create function public.panel_drafts(p_action text,p_payload jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
 select private.panel_draft_action(p_action,p_payload)
$$;
revoke all on function public.panel_drafts(text,jsonb) from public,anon,authenticated;
grant execute on function public.panel_drafts(text,jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('panel-drafts','panel-drafts',false,20971520,
 array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/ogg','audio/wav','video/mp4','video/webm',
 'application/pdf','text/csv','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
create function private.panel_draft_attachment(p_name text,p_metadata jsonb,p_insert boolean)
returns boolean language sql stable security definer set search_path = '' as $$
 select public.can_manage('upload_media') and exists (
  select 1 from private.panel_draft_files f
  where f.account=auth.uid() and p_name=f.account::text||'/'||f.digest and f.deleting_at is null and
   case when p_insert then
    f.role_name=public.staff_role() and private.panel_draft_allowed(f.scope) and f.lease_until>now()
    and (p_metadata->>'size' is null or (p_metadata->>'size')::bigint=f.bytes)
   else exists(select from private.panel_drafts d
     where d.account=auth.uid() and d.role_name=public.staff_role() and private.panel_draft_allowed(d.scope)
     and d.files @> jsonb_build_array(jsonb_build_object('hash',f.digest))) end
 )
$$;
revoke all on function private.panel_draft_attachment(text,jsonb,boolean) from public,anon,authenticated;
grant execute on function private.panel_draft_attachment(text,jsonb,boolean) to authenticated;
create policy panel_draft_upload on storage.objects for insert to authenticated
 with check(bucket_id='panel-drafts' and private.panel_draft_attachment(name,metadata,true));
create policy panel_draft_download on storage.objects for select to authenticated
 using(bucket_id='panel-drafts' and private.panel_draft_attachment(name,metadata,false));

-- El servicio solo recibe rutas del depósito temporal sin referencias. El
-- bloqueo evita que se vincule un objeto entre la comprobación y el borrado.
create function private.panel_draft_gc()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare removed int; paths jsonb;
begin
 perform pg_advisory_xact_lock(942022);
 delete from private.panel_drafts where payload is null and updated_at<now()-interval '30 days';
 update private.panel_drafts set payload=null,files='[]',token=gen_random_uuid(),updated_at=now()
  where payload is not null and updated_at<now()-interval '30 days';
 get diagnostics removed=row_count;
 delete from private.panel_draft_files f where (f.deleting_at<now()-interval '2 minutes' or (f.deleting_at is null and f.lease_until<now())) and
   not exists(select from storage.objects o where o.bucket_id='panel-drafts' and o.name=f.account::text||'/'||f.digest)
   and not exists(select from private.panel_drafts d where d.account=f.account
       and d.files @> jsonb_build_array(jsonb_build_object('hash',f.digest)));
 with candidates as (
   select f.account,f.digest from private.panel_draft_files f where f.lease_until<now() and (f.deleting_at is null or f.deleting_at<now()-interval '2 minutes')
    and not exists (select from private.panel_drafts d where d.account=f.account
      and d.files @> jsonb_build_array(jsonb_build_object('hash',f.digest)))
   order by f.deleting_at nulls first,f.lease_until limit 100
 ), claimed as (
  update private.panel_draft_files f set deleting_at=now() from candidates c
   where c.account=f.account and c.digest=f.digest returning f.account::text||'/'||f.digest as path
 )
 select coalesce(jsonb_agg(path),'[]') into paths from claimed;
 return jsonb_build_object('expired',removed,'paths',paths);
end
$$;
revoke all on function private.panel_draft_gc() from public,anon,authenticated;
grant execute on function private.panel_draft_gc() to service_role;
create function public.panel_draft_cleanup() returns jsonb language sql security invoker set search_path = '' as $$
 select private.panel_draft_gc()
$$;
revoke all on function public.panel_draft_cleanup() from public,anon,authenticated;
grant execute on function public.panel_draft_cleanup() to service_role;

do $schedule$
begin
 if to_regnamespace('cron') is not null and to_regnamespace('net') is not null and to_regnamespace('vault') is not null then
  perform cron.schedule('mpi-panel-draft-cleanup','17 * * * *',$job$
   select net.http_post(
    url:='https://cwjzokilpccpaziaoktv.supabase.co/functions/v1/panel-draft-cleanup',
    headers:=jsonb_build_object('Content-Type','application/json','x-mpi-retention-token',
     (select decrypted_secret from vault.decrypted_secrets where name='mpi-media-retention-token')),
    body:='{}'::jsonb,timeout_milliseconds:=55000)
  $job$);
 end if;
end
$schedule$;
