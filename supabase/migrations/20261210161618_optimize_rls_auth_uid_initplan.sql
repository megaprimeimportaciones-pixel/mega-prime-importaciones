alter policy calculator_settings_owner_insert
 on public.calculator_settings
 with check (
   (select public.staff_role()) = 'owner'
   and updated_by = (select auth.uid())
 );

alter policy calculator_settings_owner_update
 on public.calculator_settings
 with check (
   (select public.staff_role()) = 'owner'
   and updated_by = (select auth.uid())
 );

alter policy trade_versions_owner_insert_draft
 on public.trade_agreement_versions
 with check (
   (select public.staff_role()) = 'owner'
   and status = 'draft'
   and created_by = (select auth.uid())
 );