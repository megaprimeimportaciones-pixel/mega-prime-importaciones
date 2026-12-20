-- Meta acepta el envío antes de confirmar que el teléfono lo recibió.
alter table public.chat_notifications add column if not exists delivered_at timestamptz;
create unique index if not exists chat_notifications_provider_id_uq
  on public.chat_notifications (provider_id) where provider_id is not null;

-- Reservar el aviso de una consulta recién insertada o un aviso individual
-- del propietario. Nunca consumir el resto de la cola al activar el servicio.
create or replace function public.claim_owner_chat_alert(
  p_phone text, p_inquiry uuid, p_notice uuid, p_owner uuid
) returns uuid
language sql security invoker set search_path = ''
as $$
  update public.chat_notifications as n
  set status = 'procesando', claimed_at = now(), error = null
  where n.id = (
    select c.id
    from public.chat_notifications as c
    join public.members as m on m.id = c.user_id
    join public.notification_targets as t on t.user_id = m.id and t.phone = c.phone
    where c.phone = p_phone and m.active and m.role = 'owner'
      and t.enabled and t.consent_at is not null
      and ((p_inquiry is not null and p_notice is null and p_owner is null
            and c.inquiry_id = p_inquiry)
        or (p_inquiry is null and c.id = p_notice and c.user_id = p_owner))
    order by c.created_at, c.id
    limit 1
  )
    and n.status = 'pendiente' and n.provider_id is null
    and n.claimed_at is null and n.delivered_at is null
  returning n.id;
$$;
revoke all on function public.claim_owner_chat_alert(text, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_owner_chat_alert(text, uuid, uuid, uuid) to service_role;
