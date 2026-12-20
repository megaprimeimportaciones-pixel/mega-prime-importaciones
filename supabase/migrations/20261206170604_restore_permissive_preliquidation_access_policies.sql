BEGIN;
DROP POLICY IF EXISTS preliquidacion_solo_administrador ON public.preliquidation_scenarios;
CREATE POLICY preliquidacion_solo_administrador
ON public.preliquidation_scenarios
AS PERMISSIVE
FOR ALL
TO authenticated
USING (public.preliquidation_access() AND user_id = auth.uid())
WITH CHECK (public.preliquidation_access() AND user_id = auth.uid());

DROP POLICY IF EXISTS preliquidacion_solo_administrador ON public.tariff_entries;
CREATE POLICY preliquidacion_solo_administrador
ON public.tariff_entries
AS PERMISSIVE
FOR ALL
TO authenticated
USING (public.preliquidation_access() AND user_id = auth.uid())
WITH CHECK (public.preliquidation_access() AND user_id = auth.uid());
COMMIT;