-- Applied in production during the global security audit.
-- Public-facing SECURITY DEFINER RPCs remain available to the storefront,
-- but use an empty search_path and fully qualified application relations.
-- This prevents object-shadowing through the API-exposed public schema.

CREATE OR REPLACE FUNCTION public.public_content()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE c jsonb; r int;
BEGIN
  SELECT config, revision INTO c, r FROM public.content WHERE id=1;
  IF c IS NULL THEN RETURN NULL; END IF;
  c := pg_catalog.jsonb_set(c,'{categories}',coalesce(
    (SELECT pg_catalog.jsonb_agg(x) FROM pg_catalog.jsonb_array_elements(c->'categories') x
     WHERE coalesce((x->>'visible')::boolean,true)),'[]'::jsonb));
  c := pg_catalog.jsonb_set(c,'{products}',coalesce(
    (SELECT pg_catalog.jsonb_agg(x) FROM pg_catalog.jsonb_array_elements(c->'products') x
     WHERE coalesce((x->>'published')::boolean,true)
       AND EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(c->'categories') cat
                   WHERE cat->>'name'=x->>'category')),'[]'::jsonb));
  IF c?'reviews' THEN
    c := pg_catalog.jsonb_set(c,'{reviews,items}',coalesce(
      (SELECT pg_catalog.jsonb_agg(x) FROM pg_catalog.jsonb_array_elements(c#>'{reviews,items}') x
       WHERE x->>'approved'='true' AND x->>'permissionConfirmed'='true'),'[]'::jsonb));
  END IF;
  IF c?'customBlocks' THEN
    c := pg_catalog.jsonb_set(c,'{customBlocks}',coalesce(
      (SELECT pg_catalog.jsonb_agg(x) FROM pg_catalog.jsonb_array_elements(c->'customBlocks') x
       WHERE coalesce((x->>'visible')::boolean,true)),'[]'::jsonb));
  END IF;
  RETURN pg_catalog.jsonb_build_object('config',c,'revision',r);
END
$function$;

CREATE OR REPLACE FUNCTION public.react_to_story(story uuid,visitor_key uuid,choice text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF visitor_key IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.posts WHERE id=story AND published
      AND (expires_at IS NULL OR expires_at>pg_catalog.now())
  ) THEN RAISE EXCEPTION 'Estado no disponible'; END IF;
  IF choice IS NULL THEN
    DELETE FROM public.post_reactions WHERE post_id=story AND visitor=visitor_key;
  ELSIF choice IN ('heart','like','clap') THEN
    INSERT INTO public.post_reactions(post_id,visitor,reaction) VALUES(story,visitor_key,choice)
    ON CONFLICT(post_id,visitor) DO UPDATE
      SET reaction=excluded.reaction,updated_at=pg_catalog.now();
  ELSE RAISE EXCEPTION 'Reacción inválida'; END IF;
  RETURN public.story_reaction_counts(story);
END
$function$;

CREATE OR REPLACE FUNCTION public.story_reaction_counts(story uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT coalesce(pg_catalog.jsonb_object_agg(reaction,n),'{}'::jsonb)
  FROM (
    SELECT r.reaction,count(*) AS n
    FROM public.post_reactions r JOIN public.posts p ON p.id=r.post_id
    WHERE p.id=story AND p.published
      AND (p.expires_at IS NULL OR p.expires_at>pg_catalog.now())
    GROUP BY r.reaction
  ) s;
$function$;
