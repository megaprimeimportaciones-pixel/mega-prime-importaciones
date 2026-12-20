
drop policy if exists preliq_vat_entries_owner_delete on public.preliquidation_vat_entries;
create unique index if not exists preliq_vat_entries_document_unique
on public.preliquidation_vat_entries (
  scenario_id,
  source_type,
  coalesce(supplier_ruc,''),
  document_number
);
