
drop policy if exists preliquidacion_solo_administrador on public.preliquidation_scenarios;
create policy preliquidacion_solo_administrador
on public.preliquidation_scenarios for all to authenticated
using (public.preliquidation_access() and user_id = (select auth.uid()))
with check (public.preliquidation_access() and user_id = (select auth.uid()));

drop policy if exists preliquidacion_solo_administrador on public.tariff_entries;
create policy preliquidacion_solo_administrador
on public.tariff_entries for all to authenticated
using (public.preliquidation_access() and user_id = (select auth.uid()))
with check (public.preliquidation_access() and user_id = (select auth.uid()));

drop policy if exists preliq_vat_entries_select_access on public.preliquidation_vat_entries;
create policy preliq_vat_entries_select_access
on public.preliquidation_vat_entries for select to authenticated
using (
  public.preliquidation_owner_access()
  or (public.preliquidation_access() and user_id = (select auth.uid()))
);

drop policy if exists preliq_vat_entries_insert_pending on public.preliquidation_vat_entries;
create policy preliq_vat_entries_insert_pending
on public.preliquidation_vat_entries for insert to authenticated
with check (
  public.preliquidation_access()
  and review_status = 'pending'
  and reviewer_id is null
  and reviewed_at is null
  and approved_amount is null
  and exists (
    select 1 from public.preliquidation_scenarios s
    where s.id = scenario_id and s.user_id = preliquidation_vat_entries.user_id
  )
  and (user_id = (select auth.uid()) or public.preliquidation_owner_access())
);

drop policy if exists customer_reviews_public_read on public.customer_reviews;
drop policy if exists customer_reviews_staff_read on public.customer_reviews;
create policy customer_reviews_public_and_staff_read
on public.customer_reviews for select to anon, authenticated
using (
  status = 'approved'
  or (auth.uid() is not null and public.can_manage('manage_posts'))
);
