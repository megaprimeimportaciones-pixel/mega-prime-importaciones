begin;

alter table public.import_estimates
  add column if not exists is_archived boolean not null default false;

create table if not exists public.import_estimate_retention_settings (
  id smallint primary key default 1 check (id = 1),
  retention_days integer not null default 30 check (retention_days in (1,3,7,30,90)),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.import_estimate_retention_settings(id,retention_days)
values (1,30)
on conflict (id) do nothing;

alter table public.import_estimate_retention_settings enable row level security;
drop policy if exists import_estimate_retention_read_staff on public.import_estimate_retention_settings;
create policy import_estimate_retention_read_staff
  on public.import_estimate_retention_settings for select to authenticated
  using (coalesce(public.staff_role() = any(array['owner','editor']),false));
drop policy if exists import_estimate_retention_update_owner on public.import_estimate_retention_settings;
create policy import_estimate_retention_update_owner
  on public.import_estimate_retention_settings for update to authenticated
  using (coalesce(public.staff_role()='owner',false))
  with check (coalesce(public.staff_role()='owner',false));
grant select, update on public.import_estimate_retention_settings to authenticated;
revoke all on public.import_estimate_retention_settings from anon;

drop policy if exists import_estimates_archive_own on public.import_estimates;
create policy import_estimates_archive_own
  on public.import_estimates for update to authenticated
  using (user_id=(select auth.uid()) and coalesce(public.staff_role()=any(array['owner','editor']),false))
  with check (user_id=(select auth.uid()) and coalesce(public.staff_role()=any(array['owner','editor']),false));

create or replace function public.cleanup_import_estimates_retention()
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_days integer;
  v_deleted bigint;
begin
  select retention_days into v_days
  from public.import_estimate_retention_settings
  where id=1;

  v_days := coalesce(v_days,30);

  delete from public.import_estimates
  where is_archived = false
    and updated_at < now() - make_interval(days => v_days);

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;

revoke all on function public.cleanup_import_estimates_retention() from public, anon, authenticated;
grant execute on function public.cleanup_import_estimates_retention() to service_role;

do $schedule$
begin
  if exists(select 1 from cron.job where jobname='mpi-import-estimates-retention-daily') then
    perform cron.unschedule(jobid) from cron.job where jobname='mpi-import-estimates-retention-daily';
  end if;
  perform cron.schedule(
    'mpi-import-estimates-retention-daily',
    '30 13 * * *',
    'select public.cleanup_import_estimates_retention();'
  );
end
$schedule$;

commit;