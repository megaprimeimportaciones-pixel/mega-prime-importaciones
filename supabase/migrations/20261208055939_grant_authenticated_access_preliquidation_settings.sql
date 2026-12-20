grant select on table public.preliquidation_settings to authenticated;
grant insert, update on table public.preliquidation_settings to authenticated;
revoke delete, truncate, references, trigger on table public.preliquidation_settings from authenticated;