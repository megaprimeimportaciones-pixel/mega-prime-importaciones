-- Remove broad permissive ALL policies that OR together with and override
-- the narrower source checksum / validation-state rules.
DROP POLICY IF EXISTS preliquidacion_solo_administrador ON public.china_fta_catalog_manifest;
DROP POLICY IF EXISTS preliquidacion_solo_administrador ON public.china_fta_tariff_reference;

-- Keep dedicated SELECT/INSERT/UPDATE policies on the reference catalogue.
-- DELETE remains unavailable to the calculator account.
-- Remove identical duplicate owner-only policies, retaining one per table.
DROP POLICY IF EXISTS preliquidacion_expedientes_administrador ON public.preliquidation_scenarios;
DROP POLICY IF EXISTS preliquidacion_expedientes_administrador ON public.tariff_entries;
