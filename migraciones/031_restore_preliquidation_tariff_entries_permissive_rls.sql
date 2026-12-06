-- Restore the permissive owner-scoped policy for tariff entries as well.
-- The existing restrictive policy remains an additional mandatory guard.
DROP POLICY IF EXISTS preliquidacion_tariff_entries_owner_permissive
  ON public.tariff_entries;

CREATE POLICY preliquidacion_tariff_entries_owner_permissive
  ON public.tariff_entries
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