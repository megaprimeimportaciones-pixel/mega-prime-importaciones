drop policy trade_rates_owner_read on public.trade_agreement_rates;
drop policy trade_rates_read_active on public.trade_agreement_rates;
create policy trade_rates_read_owner_or_active
on public.trade_agreement_rates
for select to authenticated
using (
  (select public.staff_role()) = 'owner'
  or (
    (select public.calculator_staff_access())
    and exists (
      select 1
      from public.trade_agreement_versions v
      join public.trade_agreements a on a.id = v.agreement_id
      where v.id = trade_agreement_rates.version_id
        and v.status = 'published'
        and a.active_version_id = v.id
    )
  )
);

drop policy trade_versions_owner_read on public.trade_agreement_versions;
drop policy trade_versions_read_published on public.trade_agreement_versions;
create policy trade_versions_read_owner_or_published
on public.trade_agreement_versions
for select to authenticated
using (
  (select public.staff_role()) = 'owner'
  or (
    (select public.calculator_staff_access())
    and status = 'published'
  )
);

drop policy trade_agreements_owner_all on public.trade_agreements;
drop policy trade_agreements_read_active on public.trade_agreements;
create policy trade_agreements_read_owner_or_active
on public.trade_agreements
for select to authenticated
using (
  (select public.staff_role()) = 'owner'
  or (
    (select public.calculator_staff_access())
    and active_version_id is not null
  )
);
create policy trade_agreements_owner_insert
on public.trade_agreements
for insert to authenticated
with check ((select public.staff_role()) = 'owner');
create policy trade_agreements_owner_update
on public.trade_agreements
for update to authenticated
using ((select public.staff_role()) = 'owner')
with check ((select public.staff_role()) = 'owner');
create policy trade_agreements_owner_delete
on public.trade_agreements
for delete to authenticated
using ((select public.staff_role()) = 'owner');