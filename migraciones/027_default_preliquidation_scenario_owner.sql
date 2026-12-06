-- Assign each new preliquidation scenario to the authenticated Supabase user
-- when the client omits user_id. RLS continues to enforce that users can only
-- create/read/update their own scenarios and must pass preliquidation_access().
ALTER TABLE public.preliquidation_scenarios
  ALTER COLUMN user_id SET DEFAULT auth.uid();