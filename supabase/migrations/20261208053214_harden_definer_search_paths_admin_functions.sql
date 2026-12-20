
create or replace function public.staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $function$
  select m.role
  from public.members m
  where m.id = auth.uid()
    and m.active
    and exists (
      select 1
      from auth.sessions s
      where s.id = (auth.jwt()->>'session_id')::uuid
        and s.user_id = auth.uid()
        and s.created_at > m.revoked_before
    )
    and not exists (
      select 1
      from public.blocked_sessions b
      where b.id = (auth.jwt()->>'session_id')::uuid
    )
$function$;

create or replace function public.can_manage(capability text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select coalesce(
    (
      select case
        when public.staff_role() = 'owner' then true
        when capability = 'manage_visibility' then false
        when public.staff_role() = 'editor' then coalesce(
          (m.permissions ->> capability)::boolean,
          capability in (
            'edit_content',
            'upload_media',
            'manage_posts',
            'manage_videos',
            'manage_chatbot',
            'manage_inbox'
          )
        )
        else false
      end
      from public.members m
      where m.id = auth.uid()
    ),
    false
  )
$function$;

create or replace function public.enqueue_campaign(campaign uuid, phones jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  n integer;
begin
  if public.staff_role() is distinct from 'owner' then
    raise exception 'Solo propietario';
  end if;

  if not exists (
    select 1 from public.campaigns
    where id = campaign
      and not cancelled
      and consent_at is not null
  ) then
    raise exception 'Campaña inválida';
  end if;

  if phones is null or pg_catalog.jsonb_typeof(phones) <> 'array'
     or pg_catalog.jsonb_array_length(phones) > 1000 then
    raise exception 'Máximo 1000 contactos y formato de lista requerido';
  end if;

  insert into public.message_queue(campaign_id, phone)
  select campaign, x
  from pg_catalog.jsonb_array_elements_text(phones) x
  on conflict (campaign_id, phone) do nothing;

  get diagnostics n = row_count;
  return n;
end
$function$;
