
ALTER TABLE private.storage_retention_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.content_publication_backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS retention_runs_owner_read ON private.storage_retention_runs;
CREATE POLICY retention_runs_owner_read
ON private.storage_retention_runs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.id = (SELECT auth.uid())
      AND m.active = true
      AND m.role = 'owner'
  )
);

DROP POLICY IF EXISTS publication_backups_owner_read ON private.content_publication_backups;
CREATE POLICY publication_backups_owner_read
ON private.content_publication_backups
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.id = (SELECT auth.uid())
      AND m.active = true
      AND m.role = 'owner'
  )
);
