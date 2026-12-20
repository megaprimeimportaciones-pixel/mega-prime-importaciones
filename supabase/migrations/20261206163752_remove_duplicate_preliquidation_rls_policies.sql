BEGIN;
-- Remove only duplicate permissive policies whose predicates were verified identical.
DROP POLICY IF EXISTS preliquidacion_solo_administrador_permissive ON public.preliquidation_scenarios;
DROP POLICY IF EXISTS preliquidacion_tariff_entries_owner_permissive ON public.tariff_entries;
COMMIT;