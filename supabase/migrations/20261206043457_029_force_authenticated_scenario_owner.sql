-- Always derive the scenario owner from the authenticated JWT.
-- The client explicitly includes user_id in its INSERT payload, so a column
-- DEFAULT or a NULL-only trigger does not protect against a stale/mismatched ID.
-- RLS remains enabled and continues to restrict rows to auth.uid().
CREATE OR REPLACE FUNCTION public.preliquidation_assign_scenario_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Se requiere una sesión autenticada para guardar la preliquidación'
      USING ERRCODE = '42501';
  END IF;
  NEW.user_id := auth.uid();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.preliquidation_assign_scenario_owner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS preliquidation_assign_scenario_owner ON public.preliquidation_scenarios;
CREATE TRIGGER preliquidation_assign_scenario_owner
BEFORE INSERT OR UPDATE OF user_id ON public.preliquidation_scenarios
FOR EACH ROW
EXECUTE FUNCTION public.preliquidation_assign_scenario_owner();

ALTER TABLE public.preliquidation_scenarios
  ALTER COLUMN user_id SET DEFAULT auth.uid();

NOTIFY pgrst, 'reload schema';