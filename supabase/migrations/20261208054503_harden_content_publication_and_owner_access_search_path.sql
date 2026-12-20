
create or replace function public.publish_content(
  payload jsonb,
  expected_revision integer,
  description text default 'Publicación',
  restore_id bigint default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  r integer;
  old jsonb;
  old_description text;
begin
  if public.staff_role() is null then
    raise exception 'Acceso denegado';
  end if;

  if restore_id is not null then
    if public.staff_role() <> 'owner' then
      raise exception 'Solo propietario';
    end if;
    select v.config into payload
    from public.versions v
    where v.id = restore_id;
  end if;

  if payload is null
     or pg_catalog.jsonb_typeof(payload) <> 'object'
     or pg_catalog.octet_length(payload::text) > 2000000 then
    raise exception 'Contenido inválido';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(942001);

  select c.revision,c.config into r,old
  from public.content c
  where c.id=1
  for update;

  r := coalesce(r,0);

  if r <> expected_revision then
    raise exception 'CONFLICT: otro integrante publicó. Conserva tu borrador y carga la nueva versión.';
  end if;

  if old is not null then
    old_description := pg_catalog.left(coalesce(description,'Publicación'),200);

    insert into private.content_publication_backups(config,revision,description,actor)
    values(old,r,'Respaldo automático previo: '||old_description,auth.uid());

    insert into public.versions(config,revision,description,actor)
    values(old,r,old_description,auth.uid());
  end if;

  insert into public.content(id,config,revision)
  values(1,payload,r+1)
  on conflict(id) do update
    set config=excluded.config,
        revision=excluded.revision,
        updated_at=pg_catalog.now();

  delete from public.versions
  where id not in (
    select v.id from public.versions v order by v.id desc limit 30
  );

  delete from private.content_publication_backups
  where id not in (
    select b.id from private.content_publication_backups b order by b.id desc limit 30
  );

  return r+1;
end
$function$;

-- La función ya existía cuando se aplicó 20261207232835. Se conserva
-- su condición de acceso sin incluir la identidad del propietario en Git.
alter function public.preliquidation_owner_access() set search_path = '';
