-- Las reservas se reutilizan dentro de un máximo de 500 filas para todo el proyecto.
alter table private.panel_draft_files add column available boolean not null default false;
create or replace function private.panel_draft_action(p_action text,p_payload jsonb)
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
    into total,personal from private.panel_draft_files f where not f.available;
   if total+n>94371840 or personal+n>41943040 or (select count(*) from private.panel_draft_files where not available)>499 then
    raise exception 'Límite temporal de adjuntos alcanzado. El archivo sigue en este dispositivo.';
   end if;
   select coalesce(sum(coalesce((o.metadata->>'size')::bigint,0)),0) into bytes_used
    from storage.objects o where o.bucket_id<>'panel-drafts';
   if bytes_used+total+n>850000000 then raise exception 'Poco espacio disponible para archivos temporales.'; end if;
   -- Reutilizar primero una reserva ya liberada, bajo el mismo bloqueo.
   update private.panel_draft_files f set account=uid,digest=h,bytes=n,scope=sc,role_name=staff,
    lease_until=now()+interval '1 hour',deleting_at=null,available=false
    where (f.account,f.digest)=(select r.account,r.digest from private.panel_draft_files r
      where r.available limit 1);
   if found then return jsonb_build_object('exists',already);end if;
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

-- El servicio solo recibe rutas del depósito temporal sin referencias. El
-- bloqueo evita que se vincule un objeto entre la comprobación y el borrado.
create function private.panel_draft_gc()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare removed int; paths jsonb;
begin
 perform pg_advisory_xact_lock(942022);
 -- El token vacío se conserva para impedir que un dispositivo antiguo reponga un borrador vencido.
 update private.panel_drafts set payload=null,files='[]',token=gen_random_uuid(),updated_at=now()
  where payload is not null and updated_at<now()-interval '30 days';
 get diagnostics removed=row_count;
 -- Solo liberar reservas cuando Storage ya confirma que no queda el adjunto.
 update private.panel_draft_files f
   set account=gen_random_uuid(),digest=repeat('0',64),bytes=1,scope='',role_name='',
       lease_until='-infinity',deleting_at=null,available=true
   where not f.available and (f.deleting_at<now()-interval '2 minutes' or (f.deleting_at is null and f.lease_until<now())) and
   not exists(select from storage.objects o where o.bucket_id='panel-drafts' and o.name=f.account::text||'/'||f.digest)
   and not exists(select from private.panel_drafts d where d.account=f.account
       and d.files @> jsonb_build_array(jsonb_build_object('hash',f.digest)));
 with candidates as (
   select f.account,f.digest from private.panel_draft_files f where not f.available and f.lease_until<now() and (f.deleting_at is null or f.deleting_at<now()-interval '2 minutes')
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

