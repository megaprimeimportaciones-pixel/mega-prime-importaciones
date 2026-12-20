
CREATE OR REPLACE FUNCTION public.record_storage_retention_run(
  p_started_at timestamptz,
  p_finished_at timestamptz,
  p_scanned integer,
  p_referenced integer,
  p_deleted integer,
  p_failed integer,
  p_bytes bigint,
  p_details jsonb
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $$
  INSERT INTO private.storage_retention_runs(
    started_at, finished_at, scanned_objects, retained_referenced,
    deleted_objects, failed_objects, bytes_reclaimed, details
  )
  VALUES (
    p_started_at, p_finished_at, p_scanned, p_referenced,
    p_deleted, p_failed, p_bytes, COALESCE(p_details, '{}'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.record_storage_retention_run(timestamptz,timestamptz,integer,integer,integer,integer,bigint,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_storage_retention_run(timestamptz,timestamptz,integer,integer,integer,integer,bigint,jsonb) TO service_role;
