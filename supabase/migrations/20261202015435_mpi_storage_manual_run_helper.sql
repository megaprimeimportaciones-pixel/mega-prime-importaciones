
CREATE OR REPLACE FUNCTION public.run_media_retention_cleanup_now()
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, vault, net
AS $$
  SELECT net.http_post(
    url := 'https://cwjzokilpccpaziaoktv.supabase.co/functions/v1/media-retention-cleanup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-mpi-retention-token', (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'mpi-media-retention-token'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$;

REVOKE ALL ON FUNCTION public.run_media_retention_cleanup_now() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_media_retention_cleanup_now() TO service_role;
