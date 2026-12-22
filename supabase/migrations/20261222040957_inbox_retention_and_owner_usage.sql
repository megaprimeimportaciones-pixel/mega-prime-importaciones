-- La antigüedad de una solicitud abierta no interviene en su conservación.
alter table public.inquiries add column resolved_at timestamptz;

-- Si hay cierres anteriores sin fecha comprobable, darles el plazo íntegro.
update public.inquiries set resolved_at = statement_timestamp()
where status = 'resuelta' and resolved_at is null;

create function private.track_inquiry_resolution()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.status is distinct from 'resuelta' then
    new.resolved_at := null;
  elsif tg_op = 'INSERT' or old.status is distinct from 'resuelta' then
    new.resolved_at := statement_timestamp();
  else
    -- Ni un segundo clic en Resuelto ni una fecha enviada por el cliente cambian el cierre.
    new.resolved_at := old.resolved_at;
  end if;
  return new;
end;
$$;
revoke all on function private.track_inquiry_resolution() from public, anon, authenticated, service_role;

create trigger track_inquiry_resolution
before insert or update of status, resolved_at on public.inquiries
for each row execute function private.track_inquiry_resolution();

create index inquiries_resolved_at_idx on public.inquiries (resolved_at)
  where status = 'resuelta';

-- 08:15 UTC = 03:15 en Ecuador continental. Las notas y los avisos vinculados
-- se limpian mediante sus claves foráneas ON DELETE CASCADE.
select cron.schedule('mpi-inbox-retention-daily', '15 8 * * *', $job$
  delete from public.inquiries
  where status = 'resuelta' and kind in ('chat', 'cotizacion')
    and resolved_at <= now() - interval '90 days';
$job$);

-- Solo el propietario con sesión activa puede leer los totales del proyecto.
-- El navegador no recibe nombres, rutas, metadatos ni claves de servicio.
create function private.owner_project_usage()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.staff_role() is distinct from 'owner' then
    raise exception 'Se requiere una sesión de propietario activa' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'database_bytes', (select sum(pg_database_size(datname)) from pg_catalog.pg_database),
    'storage_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'measured_at', statement_timestamp()
  );
end;
$$;
revoke all on function private.owner_project_usage() from public, anon, authenticated, service_role;
grant execute on function private.owner_project_usage() to authenticated;

create function public.owner_project_usage()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.owner_project_usage();
$$;
revoke all on function public.owner_project_usage() from public, anon, authenticated, service_role;
grant execute on function public.owner_project_usage() to authenticated;

notify pgrst, 'reload schema';
