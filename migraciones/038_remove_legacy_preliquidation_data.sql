-- Sustituir el helper heredado por una comprobación de roles de la Calculadora Premium.
create or replace function public.calculator_staff_access()
returns boolean language sql stable security definer
set search_path=pg_catalog,public
as $$ select coalesce(public.staff_role() in ('owner','editor'),false); $$;
grant execute on function public.calculator_staff_access() to authenticated;

drop policy if exists calculator_settings_read_staff on public.calculator_settings;
create policy calculator_settings_read_staff on public.calculator_settings
 for select to authenticated using ((select public.calculator_staff_access()));
drop policy if exists trade_rates_read_active on public.trade_agreement_rates;
create policy trade_rates_read_active on public.trade_agreement_rates
 for select to authenticated using (
  (select public.calculator_staff_access()) and exists (
   select 1 from public.trade_agreement_versions v
   join public.trade_agreements a on a.id=v.agreement_id
   where v.id=trade_agreement_rates.version_id and v.status='published' and a.active_version_id=v.id
  )
);
drop policy if exists trade_versions_read_published on public.trade_agreement_versions;
create policy trade_versions_read_published on public.trade_agreement_versions
 for select to authenticated using ((select public.calculator_staff_access()) and status='published');
drop policy if exists trade_agreements_read_active on public.trade_agreements;
create policy trade_agreements_read_active on public.trade_agreements
 for select to authenticated using ((select public.calculator_staff_access()) and active_version_id is not null);

-- Retirar políticas de evidencias del flujo antiguo. Los objetos del bucket privado
-- requieren eliminación mediante Storage API, no mediante SQL.
drop policy if exists preliq_vat_evidence_insert on storage.objects;
drop policy if exists preliq_vat_evidence_select on storage.objects;

-- Eliminar solo las tablas heredadas. Se conserva import_estimates y el TLC versionado.
drop table if exists public.preliquidation_vat_events cascade;
drop table if exists public.preliquidation_vat_entries cascade;
drop table if exists public.preliquidation_scenarios cascade;
drop table if exists public.preliquidation_settings cascade;
drop table if exists public.tariff_entries cascade;
drop table if exists public.china_fta_tariff_reference cascade;
drop table if exists public.china_fta_catalog_manifest cascade;
drop table if exists public.import_tariff_reference cascade;
drop schema if exists preliquidacion_private cascade;

drop function if exists public.preliquidation_account_access() cascade;
drop function if exists public.preliquidation_account_admin(text,uuid,text) cascade;
drop function if exists public.preliquidation_assign_scenario_owner() cascade;
drop function if exists public.preliquidation_owner_access() cascade;
drop function if exists public.preliquidation_vat_audit() cascade;
drop function if exists public.preliquidation_vat_events_immutable() cascade;
drop function if exists public.finalize_china_fta_catalog_import(text) cascade;
drop function if exists public.validate_china_fta_reference_row() cascade;
drop function if exists public.preliquidation_access() cascade;
