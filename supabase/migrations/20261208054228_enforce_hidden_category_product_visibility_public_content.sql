
create or replace function public.public_content()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  c jsonb;
  r integer;
begin
  select config, revision into c, r
  from public.content
  where id = 1;

  if c is null then
    return null;
  end if;

  c := pg_catalog.jsonb_set(
    c, '{categories}',
    coalesce(
      (
        select pg_catalog.jsonb_agg(x)
        from pg_catalog.jsonb_array_elements(c->'categories') x
        where coalesce((x->>'visible')::boolean, true)
      ),
      '[]'::jsonb
    )
  );

  c := pg_catalog.jsonb_set(
    c, '{products}',
    coalesce(
      (
        select pg_catalog.jsonb_agg(x)
        from pg_catalog.jsonb_array_elements(c->'products') x
        where coalesce((x->>'published')::boolean, true)
          and exists (
            select 1
            from pg_catalog.jsonb_array_elements((select config from public.content where id = 1)->'categories') cat
            where cat->>'name' = x->>'category'
              and coalesce((cat->>'visible')::boolean, true)
          )
      ),
      '[]'::jsonb
    )
  );

  if c ? 'reviews' then
    c := pg_catalog.jsonb_set(
      c, '{reviews,items}',
      coalesce(
        (
          select pg_catalog.jsonb_agg(x)
          from pg_catalog.jsonb_array_elements(c#>'{reviews,items}') x
          where x->>'approved' = 'true'
            and x->>'permissionConfirmed' = 'true'
        ),
        '[]'::jsonb
      )
    );
  end if;

  if c ? 'customBlocks' then
    c := pg_catalog.jsonb_set(
      c, '{customBlocks}',
      coalesce(
        (
          select pg_catalog.jsonb_agg(x)
          from pg_catalog.jsonb_array_elements(c->'customBlocks') x
          where coalesce((x->>'visible')::boolean, true)
        ),
        '[]'::jsonb
      )
    );
  end if;

  return pg_catalog.jsonb_build_object('config', c, 'revision', r);
end
$function$;
