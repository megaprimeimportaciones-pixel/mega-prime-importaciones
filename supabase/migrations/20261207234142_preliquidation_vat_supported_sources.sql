
alter table public.preliquidation_vat_entries
  drop constraint if exists preliquidation_vat_entries_source_type_check;
alter table public.preliquidation_vat_entries
  add constraint preliquidation_vat_entries_source_type_check
  check (source_type in ('import_dai','local_invoice'));
