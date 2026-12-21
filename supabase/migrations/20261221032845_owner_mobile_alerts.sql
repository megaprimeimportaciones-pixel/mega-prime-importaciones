-- Los navegadores se registran por decisión del propietario. El teléfono de WhatsApp
-- solo sirve de referencia visual. Nunca se utiliza como dirección de Web Push.
create schema if not exists private;
create table private.owner_push_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.members(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) between 30 and 1800 and endpoint like 'https://%'),
  keys jsonb not null check (jsonb_typeof(keys) = 'object' and keys ?& array['auth','p256dh']),
  registered_at timestamptz not null default now(),
  last_test_at timestamptz
);
create index owner_push_devices_owner on private.owner_push_devices(owner_id);
alter table private.owner_push_devices enable row level security;
revoke all on private.owner_push_devices from public, anon, authenticated;

-- Crear una sola identidad VAPID para ambas funciones, también con altas simultáneas.
create function public.mp_mobile_keys(p_candidate jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pair jsonb;
begin
  if p_candidate is not null then
    perform pg_advisory_xact_lock(49421871536);
  end if;
  select decrypted_secret::jsonb into pair from vault.decrypted_secrets where name = 'mp_owner_push_v1';
  if pair is null and p_candidate is not null then
    if length(coalesce(p_candidate->>'publicKey','')) <> 87
      or length(coalesce(p_candidate#>>'{privateJWK,d}','')) <> 43 then
      raise exception 'Credenciales de avisos no válidas';
    end if;
    perform vault.create_secret(p_candidate::text, 'mp_owner_push_v1', 'Avisos privados de consultas y cotizaciones');
    pair := p_candidate;
  end if;
  return pair;
end;
$$;
revoke all on function public.mp_mobile_keys(jsonb) from public, anon, authenticated;
grant execute on function public.mp_mobile_keys(jsonb) to service_role;

-- La función de borde obtiene p_owner de la sesión validada. Solo el servidor
-- puede consultar suscripciones, y solo para el envío o la prueba solicitada.
create function public.mp_mobile_devices(
  p_action text, p_owner uuid default null, p_endpoint text default null,
  p_keys jsonb default null, p_stale_id uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  devices jsonb;
  item private.owner_push_devices%rowtype;
begin
  if p_action = 'recipients' then
    select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'endpoint',d.endpoint,'keys',d.keys)),'[]'::jsonb)
      into devices from private.owner_push_devices d
      join public.members m on m.id = d.owner_id
      where m.active and m.role = 'owner' and (m.revoked_before is null or d.registered_at > m.revoked_before);
    return devices;
  elsif p_action = 'expired' then
    delete from private.owner_push_devices where id = p_stale_id;
    return jsonb_build_object('ok',true);
  end if;
  if not exists(select 1 from public.members where id = p_owner and active and role = 'owner') then
    raise exception 'Se requiere una cuenta de propietario activa';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text,345672));
  delete from private.owner_push_devices d using public.members m
    where d.owner_id = p_owner and m.id = d.owner_id and d.registered_at <= m.revoked_before;
  if p_action = 'status' then
    return jsonb_build_object(
      'enabled',exists(select 1 from private.owner_push_devices where owner_id = p_owner and endpoint = p_endpoint),
      'count',(select count(*) from private.owner_push_devices where owner_id = p_owner),
      'last4',(select right(phone,4) from public.notification_targets where user_id = p_owner and enabled and consent_at is not null)
    );
  elsif p_action = 'subscribe' then
    if (select count(*) from private.owner_push_devices where owner_id = p_owner) >= 8
      and not exists(select 1 from private.owner_push_devices where owner_id = p_owner and endpoint = p_endpoint) then
      return jsonb_build_object('ok',false,'reason','limit');
    end if;
    insert into private.owner_push_devices as d(owner_id,endpoint,keys) values(p_owner,p_endpoint,p_keys)
      on conflict(endpoint) do update set keys=excluded.keys,registered_at=now(),id=gen_random_uuid()
      where d.owner_id = excluded.owner_id;
    if not found then return jsonb_build_object('ok',false,'reason','conflict'); end if;
  elsif p_action = 'unsubscribe' then
    delete from private.owner_push_devices where owner_id = p_owner and endpoint = p_endpoint;
  elsif p_action = 'disableAll' then
    delete from private.owner_push_devices where owner_id = p_owner;
  elsif p_action = 'test' then
    update private.owner_push_devices set last_test_at = now()
      where owner_id = p_owner and endpoint = p_endpoint
        and (last_test_at is null or last_test_at < now() - interval '10 seconds')
      returning * into item;
    if not found then return jsonb_build_object('ok',false,'reason','retry'); end if;
    return jsonb_build_object('ok',true,'id',item.id,'endpoint',item.endpoint,'keys',item.keys);
  else
    raise exception 'Acción de avisos no válida';
  end if;
  return jsonb_build_object('ok',true);
end;
$$;
revoke all on function public.mp_mobile_devices(text,uuid,text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.mp_mobile_devices(text,uuid,text,jsonb,uuid) to service_role;
