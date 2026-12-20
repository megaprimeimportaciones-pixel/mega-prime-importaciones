
CREATE OR REPLACE FUNCTION public.get_storage_usage_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, storage
AS $$
  WITH buckets AS (
    SELECT
      bucket_id,
      COUNT(*)::bigint AS files,
      COALESCE(SUM(COALESCE((metadata->>'size')::bigint, 0)), 0)::bigint AS bytes
    FROM storage.objects
    GROUP BY bucket_id
  ),
  totals AS (
    SELECT
      COALESCE(SUM(files), 0)::bigint AS files,
      COALESCE(SUM(bytes), 0)::bigint AS bytes
    FROM buckets
  )
  SELECT jsonb_build_object(
    'quota_bytes', 1073741824,
    'total_files', totals.files,
    'total_bytes', totals.bytes,
    'used_percent', ROUND((totals.bytes::numeric / 1073741824) * 100, 2),
    'alert_level', CASE
      WHEN totals.bytes >= 1020054732 THEN 'critical'
      WHEN totals.bytes >= 912680550 THEN 'warning'
      WHEN totals.bytes >= 751619277 THEN 'notice'
      ELSE 'normal'
    END,
    'buckets', COALESCE((
      SELECT jsonb_object_agg(
        buckets.bucket_id,
        jsonb_build_object('files', buckets.files, 'bytes', buckets.bytes)
      )
      FROM buckets
    ), '{}'::jsonb)
  )
  FROM totals;
$$;

REVOKE ALL ON FUNCTION public.get_storage_usage_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_storage_usage_summary() TO service_role;
