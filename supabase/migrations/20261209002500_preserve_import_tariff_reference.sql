-- Preserve the verified tariff schedule for the new estimator before legacy cleanup.
create table if not exists public.import_tariff_reference
(like public.china_fta_tariff_reference including defaults including constraints including indexes);
insert into public.import_tariff_reference
select * from public.china_fta_tariff_reference
on conflict do nothing;
alter table public.import_tariff_reference enable row level security;
revoke all on public.import_tariff_reference from anon, public;
grant select on public.import_tariff_reference to authenticated;
drop policy if exists import_tariff_reference_read_authenticated on public.import_tariff_reference;
create policy import_tariff_reference_read_authenticated
on public.import_tariff_reference for select to authenticated using (true);
