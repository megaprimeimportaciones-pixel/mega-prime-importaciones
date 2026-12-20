
CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS private.storage_retention_runs (
  id bigserial PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  scanned_objects integer NOT NULL DEFAULT 0,
  retained_referenced integer NOT NULL DEFAULT 0,
  deleted_objects integer NOT NULL DEFAULT 0,
  failed_objects integer NOT NULL DEFAULT 0,
  bytes_reclaimed bigint NOT NULL DEFAULT 0,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);

REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.verify_storage_retention_secret(p_token text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, vault
AS $$
  SELECT COALESCE(
    EXISTS (
      SELECT 1 FROM vault.decrypted_secrets
      WHERE name = 'mpi-media-retention-token'
        AND decrypted_secret = p_token
    ),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.verify_storage_retention_secret(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_storage_retention_secret(text) TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'mpi-media-retention-token') THEN
    PERFORM vault.create_secret(
      encode(gen_random_bytes(32), 'hex'),
      'mpi-media-retention-token',
      'Autenticación interna del proceso programado de limpieza de multimedia de Mega Prime',
      NULL
    );
  END IF;
END $$;
