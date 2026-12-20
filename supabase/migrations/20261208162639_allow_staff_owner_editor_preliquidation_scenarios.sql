create or replace function public.preliquidation_access()
returns boolean
language sql
stable
set search_path = ''
as $function$
  select
    coalesce(public.staff_role() in ('owner','editor'), false)
    or public.preliquidation_account_access()
$function$;