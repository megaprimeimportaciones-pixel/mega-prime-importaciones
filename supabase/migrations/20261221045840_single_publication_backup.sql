-- La tienda tiene una sola publicación. La revisión interna sigue protegiendo
-- las ediciones simultáneas. El único respaldo lo lee el propietario mediante RLS.
-- Aplicar en una transacción, como las demás migraciones de Supabase.
do $retention$
declare
  current_row public.content%rowtype;
  previous_row public.versions%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(942001);
  lock table public.content, public.versions in share row exclusive mode;
  lock table private.content_publication_backups in access exclusive mode;
  select * into current_row from public.content where id=1;

  -- Antes de retirar la copia interna, verificar que no incluya datos únicos.
  if exists (
    select 1 from private.content_publication_backups b
    where not exists (select 1 from public.versions v where v.revision=b.revision and v.config=b.config)
      and not (b.revision is not distinct from current_row.revision and b.config is not distinct from current_row.config)
  ) then
    raise exception 'Hay respaldos internos sin cotejar. No se modificó el historial.';
  end if;
  if exists (select 1 from public.versions) then
    select v.* into previous_row from public.versions v
    where v.revision < current_row.revision
      and v.config is distinct from current_row.config
    order by v.revision desc, v.id desc limit 1;
    if previous_row.id is null or pg_catalog.jsonb_typeof(previous_row.config) <> 'object'
       or pg_catalog.octet_length(previous_row.config::text) > 2000000
       or exists (select 1 from public.versions v where v.revision >= current_row.revision and v.config is distinct from current_row.config) then
      raise exception 'Falta una versión anterior recuperable. No se modificó el historial.';
    end if;
    delete from public.versions where id <> previous_row.id;
    if not exists (select 1 from public.versions v where v.id=previous_row.id and v.config=previous_row.config) then
      raise exception 'No se pudo comprobar el respaldo. Se canceló la limpieza.';
    end if;
  end if;
  -- Solo queda vacía la tabla duplicada. Se mantienen su definición y permisos.
  truncate table private.content_publication_backups;
end;
$retention$;

create unique index if not exists versions_single_emergency_backup
  on public.versions ((true));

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
  previous_config jsonb;
  caller_role text := public.staff_role();
begin
  if caller_role is null then
    raise exception 'Acceso denegado';
  end if;
  if restore_id is not null and caller_role <> 'owner' then
    raise exception 'Solo propietario';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(942001);
  select c.revision,c.config into r,previous_config
    from public.content c where c.id=1 for update;
  r := coalesce(r,0);
  if r is distinct from expected_revision then
    raise exception 'CONFLICT: otro integrante publicó. Conserva tu borrador y carga la nueva versión.';
  end if;

  if restore_id is not null then
    select v.config into payload from public.versions v where v.id=restore_id;
    if not found then
      raise exception 'El respaldo ya cambió. Actualiza el panel para revisarlo.';
    end if;
  end if;
  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'object'
     or pg_catalog.octet_length(payload::text) > 2000000 then
    raise exception 'Contenido inválido';
  end if;

  -- Un doble clic o una petición del panel anterior sin cambios no debe
  -- sustituir el último respaldo útil por una copia de la publicación vigente.
  if previous_config=payload then
    return r;
  end if;

  -- Ambas escrituras se confirman juntas. Si la validación de la tienda
  -- rechaza un cambio, PostgreSQL conserva el respaldo y el contenido vigentes.
  insert into public.content(id,config,revision)
    values(1,payload,r+1)
    on conflict(id) do update
      set config=excluded.config,revision=excluded.revision,updated_at=pg_catalog.now();

  if previous_config is not null then
    delete from public.versions;
    insert into public.versions(config,revision,description,actor)
      values(previous_config,r,pg_catalog.left(coalesce(description,'Publicación'),200),auth.uid());
  end if;
  return r+1;
end
$function$;

revoke all on function public.publish_content(jsonb,integer,text,bigint) from public,anon;
grant execute on function public.publish_content(jsonb,integer,text,bigint) to authenticated;
