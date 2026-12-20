
CREATE OR REPLACE FUNCTION public.find_referenced_storage_objects(p_object_names text[])
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  t record;
  found_names text[];
  all_found text[] := ARRAY[]::text[];
BEGIN
  IF p_object_names IS NULL OR cardinality(p_object_names) = 0 THEN
    RETURN all_found;
  END IF;

  FOR t IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT IN ('storage_retention_runs')
  LOOP
    EXECUTE format(
      'SELECT COALESCE(array_agg(DISTINCT n), ARRAY[]::text[])
       FROM %I.%I AS row_data
       CROSS JOIN unnest($1) AS n
       WHERE to_jsonb(row_data)::text ILIKE (''%%'' || n || ''%%'')',
      t.schemaname, t.tablename
    )
    INTO found_names
    USING p_object_names;

    IF found_names IS NOT NULL AND cardinality(found_names) > 0 THEN
      all_found := all_found || found_names;
    END IF;
  END LOOP;

  SELECT COALESCE(array_agg(DISTINCT x), ARRAY[]::text[])
  INTO all_found
  FROM unnest(all_found) AS x;

  RETURN all_found;
END;
$$;

REVOKE ALL ON FUNCTION public.find_referenced_storage_objects(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_referenced_storage_objects(text[]) TO service_role;
