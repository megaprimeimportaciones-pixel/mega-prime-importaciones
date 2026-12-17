-- Enforce ownership for every new scenario even when an older client explicitly
-- sends user_id: null (which bypasses a column DEFAULT).
CREATE OR REPLACE FUNCTION public.preliquidation_assign_scenario_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.preliquidation_assign_scenario_owner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS preliquidation_assign_scenario_owner ON public.preliquidation_scenarios;
CREATE TRIGGER preliquidation_assign_scenario_owner
BEFORE INSERT ON public.preliquidation_scenarios
FOR EACH ROW
EXECUTE FUNCTION public.preliquidation_assign_scenario_owner();

ALTER TABLE public.preliquidation_scenarios
  ALTER COLUMN user_id SET DEFAULT auth.uid();

NOTIFY pgrst, 'reload schema';