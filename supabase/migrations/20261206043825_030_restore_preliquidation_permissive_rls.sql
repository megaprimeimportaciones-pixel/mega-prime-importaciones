-- Restore the missing permissive RLS policy for calculator scenarios.
-- The existing restrictive policy remains in place as an additional guard.
-- PostgreSQL requires at least one permissive policy to grant access.
DROP POLICY IF EXISTS preliquidacion_solo_administrador_permissive
  ON public.preliquidation_scenarios;

CREATE POLICY preliquidacion_solo_administrador_permissive
  ON public.preliquidation_scenarios
  AS PERMISSIVE
  FOR ALL
  TO authenticated
  USING (
    (SELECT public.preliquidation_access())
    AND user_id = (SELECT auth.uid())
  )
  WITH CHECK (
    (SELECT public.preliquidation_access())
    AND user_id = (SELECT auth.uid())
  );

NOTIFY pgrst, 'reload schema';