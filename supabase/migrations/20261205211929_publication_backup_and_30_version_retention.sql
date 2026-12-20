
CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE IF NOT EXISTS private.content_publication_backups (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  config jsonb NOT NULL,
  revision integer NOT NULL,
  description text NOT NULL DEFAULT 'Respaldo previo a publicación',
  actor uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS content_publication_backups_created_idx
  ON private.content_publication_backups (created_at DESC);

REVOKE ALL ON private.content_publication_backups FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

INSERT INTO private.content_publication_backups(config,revision,description,actor)
SELECT config,revision,'Respaldo inicial independiente antes de activar la política de 30 versiones',auth.uid()
FROM public.content
WHERE id=1
  AND NOT EXISTS (SELECT 1 FROM private.content_publication_backups);

CREATE OR REPLACE FUNCTION public.publish_content(
  payload jsonb,
  expected_revision integer,
  description text DEFAULT 'Publicación',
  restore_id bigint DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public','private'
AS $function$
DECLARE
  r integer;
  old jsonb;
  old_description text;
BEGIN
  IF public.staff_role() IS NULL THEN
    RAISE EXCEPTION 'Acceso denegado';
  END IF;

  IF restore_id IS NOT NULL THEN
    IF public.staff_role() <> 'owner' THEN
      RAISE EXCEPTION 'Solo propietario';
    END IF;
    SELECT config INTO payload FROM public.versions WHERE id=restore_id;
  END IF;

  IF payload IS NULL OR jsonb_typeof(payload) <> 'object'
     OR octet_length(payload::text) > 2000000 THEN
    RAISE EXCEPTION 'Contenido inválido';
  END IF;

  PERFORM pg_advisory_xact_lock(942001);

  SELECT revision,config INTO r,old
  FROM public.content WHERE id=1 FOR UPDATE;
  r := coalesce(r,0);

  IF r <> expected_revision THEN
    RAISE EXCEPTION 'CONFLICT: otro integrante publicó. Conserva tu borrador y carga la nueva versión.';
  END IF;

  IF old IS NOT NULL THEN
    old_description := left(coalesce(description,'Publicación'),200);

    -- Copia independiente, separada del historial operativo.
    INSERT INTO private.content_publication_backups(config,revision,description,actor)
    VALUES(old,r,'Respaldo automático previo: '||old_description,auth.uid());

    -- Historial visible para restauración desde el administrador.
    INSERT INTO public.versions(config,revision,description,actor)
    VALUES(old,r,old_description,auth.uid());
  END IF;

  INSERT INTO public.content(id,config,revision)
  VALUES(1,payload,r+1)
  ON CONFLICT(id) DO UPDATE
    SET config=excluded.config,
        revision=excluded.revision,
        updated_at=now();

  -- Conservar solo las 30 versiones operativas más recientes.
  DELETE FROM public.versions
  WHERE id NOT IN (
    SELECT id FROM public.versions ORDER BY id DESC LIMIT 30
  );

  -- Conservar 30 copias independientes para limitar el crecimiento.
  DELETE FROM private.content_publication_backups
  WHERE id NOT IN (
    SELECT id FROM private.content_publication_backups ORDER BY id DESC LIMIT 30
  );

  RETURN r+1;
END
$function$;

REVOKE ALL ON FUNCTION public.publish_content(jsonb,integer,text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_content(jsonb,integer,text,bigint) TO authenticated;

DELETE FROM public.versions
WHERE id NOT IN (SELECT id FROM public.versions ORDER BY id DESC LIMIT 30);
