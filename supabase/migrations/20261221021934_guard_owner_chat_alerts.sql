-- Los disparadores de alta y cierre usan la misma función interna.
-- Ninguna de estas operaciones envía mensajes ni recorre el historial.
create or replace function public.queue_chat_notifications()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.kind in ('chat', 'cotizacion') and new.status in ('pendiente', 'en proceso') then
      insert into public.chat_notifications (inquiry_id, user_id, phone)
      select new.id, t.user_id, t.phone
      from public.notification_targets as t
      join public.members as m on m.id = t.user_id
      where m.role = 'owner' and m.active
        and t.enabled and t.consent_at is not null
      on conflict (inquiry_id, user_id) do nothing;
    end if;
  elsif tg_op = 'UPDATE' and new.status = 'resuelta' and old.status is distinct from new.status then
    -- Una reserva o una respuesta de Meta puede estar en curso. Conservarla.
    update public.chat_notifications
    set status = 'cancelado'
    where inquiry_id = new.id and status = 'pendiente'
      and claimed_at is null and provider_id is null and delivered_at is null;
  end if;
  return new;
end;
$$;

revoke all on function public.queue_chat_notifications() from public, anon, authenticated, service_role;

-- new_chat_inquiry ya cubre las altas. Reabrir una consulta no crea otro aviso.
create or replace trigger close_chat_inquiry
after update of status on public.inquiries
for each row when (new.status = 'resuelta' and old.status is distinct from new.status)
execute function public.queue_chat_notifications();
