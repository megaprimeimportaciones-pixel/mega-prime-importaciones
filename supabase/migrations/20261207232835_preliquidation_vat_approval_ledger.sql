
create table if not exists public.preliquidation_vat_entries (
  id uuid primary key default gen_random_uuid(),
  scenario_id uuid not null references public.preliquidation_scenarios(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  source_type text not null check (source_type in ('import_dai','local_invoice','freight','insurance','other')),
  supplier_name text,
  supplier_ruc text,
  document_number text not null,
  document_date date,
  tax_base numeric(18,4) not null default 0 check (tax_base >= 0),
  vat_rate numeric(9,4) not null default 15 check (vat_rate between 0 and 100),
  vat_amount numeric(18,4) not null check (vat_amount > 0),
  evidence_path text not null,
  evidence_sha256 text not null check (evidence_sha256 ~ '^[a-f0-9]{64}$'),
  verification_reference text,
  verification_status text not null default 'pending' check (verification_status in ('pending','verified','not_verified','rejected_by_source')),
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  approved_amount numeric(18,4),
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint preliq_vat_approved_amount_valid check (
    (review_status <> 'approved' and approved_amount is null)
    or (review_status = 'approved' and approved_amount is not null and approved_amount > 0 and approved_amount <= vat_amount)
  ),
  constraint preliq_vat_review_fields_valid check (
    (review_status = 'pending' and reviewer_id is null and reviewed_at is null)
    or (review_status in ('approved','rejected') and reviewer_id is not null and reviewed_at is not null)
  ),
  constraint preliq_vat_evidence_path_valid check (
    evidence_path like ('iva/' || scenario_id::text || '/%')
  )
);

create index if not exists preliq_vat_entries_scenario_idx
  on public.preliquidation_vat_entries(scenario_id, created_at desc);
create index if not exists preliq_vat_entries_user_status_idx
  on public.preliquidation_vat_entries(user_id, review_status, created_at desc);

create table if not exists public.preliquidation_vat_events (
  id bigint generated always as identity primary key,
  entry_id uuid not null references public.preliquidation_vat_entries(id) on delete cascade,
  actor_id uuid,
  event_type text not null check (event_type in ('created','approved','rejected','updated')),
  old_status text,
  new_status text,
  event_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists preliq_vat_events_entry_idx
  on public.preliquidation_vat_events(entry_id, created_at);

alter table public.preliquidation_vat_entries enable row level security;
alter table public.preliquidation_vat_events enable row level security;

drop policy if exists preliq_vat_entries_select_access on public.preliquidation_vat_entries;
create policy preliq_vat_entries_select_access
on public.preliquidation_vat_entries for select to authenticated
using (
  public.preliquidation_owner_access()
  or (public.preliquidation_access() and user_id = auth.uid())
);

drop policy if exists preliq_vat_entries_insert_pending on public.preliquidation_vat_entries;
create policy preliq_vat_entries_insert_pending
on public.preliquidation_vat_entries for insert to authenticated
with check (
  public.preliquidation_access()
  and review_status = 'pending'
  and reviewer_id is null
  and reviewed_at is null
  and approved_amount is null
  and exists (
    select 1 from public.preliquidation_scenarios s
    where s.id = scenario_id
      and s.user_id = preliquidation_vat_entries.user_id
  )
  and (user_id = auth.uid() or public.preliquidation_owner_access())
);

drop policy if exists preliq_vat_entries_owner_update on public.preliquidation_vat_entries;
create policy preliq_vat_entries_owner_update
on public.preliquidation_vat_entries for update to authenticated
using (public.preliquidation_owner_access())
with check (public.preliquidation_owner_access());

drop policy if exists preliq_vat_entries_owner_delete on public.preliquidation_vat_entries;
create policy preliq_vat_entries_owner_delete
on public.preliquidation_vat_entries for delete to authenticated
using (public.preliquidation_owner_access());

drop policy if exists preliq_vat_events_owner_select on public.preliquidation_vat_events;
create policy preliq_vat_events_owner_select
on public.preliquidation_vat_events for select to authenticated
using (public.preliquidation_owner_access());

revoke all on public.preliquidation_vat_entries from anon;
revoke all on public.preliquidation_vat_events from anon;
grant select, insert, update, delete on public.preliquidation_vat_entries to authenticated;
grant select on public.preliquidation_vat_events to authenticated;
grant usage, select on sequence public.preliquidation_vat_events_id_seq to authenticated;

create or replace function public.preliquidation_vat_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event text;
begin
  if tg_op = 'INSERT' then
    if new.review_status <> 'pending' or new.reviewer_id is not null or new.reviewed_at is not null or new.approved_amount is not null then
      raise exception 'Las nuevas evidencias deben ingresar pendientes de revisión.';
    end if;
    new.updated_at := pg_catalog.now();
    insert into public.preliquidation_vat_events(entry_id, actor_id, event_type, old_status, new_status, event_data)
    values (new.id, auth.uid(), 'created', null, new.review_status,
      jsonb_build_object('document_number',new.document_number,'source_type',new.source_type,'vat_amount',new.vat_amount,'evidence_sha256',new.evidence_sha256));
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.review_status in ('approved','rejected') then
      raise exception 'Una revisión cerrada no se puede modificar. Cree una nueva evidencia o solicite reapertura al propietario.';
    end if;
    if new.review_status is distinct from old.review_status then
      if not public.preliquidation_owner_access() then
        raise exception 'Solo el propietario puede aprobar o rechazar créditos de IVA.';
      end if;
      if new.review_status = 'approved' then
        if new.approved_amount is null or new.approved_amount <= 0 or new.approved_amount > new.vat_amount or new.evidence_path is null or new.evidence_sha256 is null then
          raise exception 'La aprobación requiere evidencia y un importe aprobado válido.';
        end if;
      elsif new.review_status = 'rejected' then
        if coalesce(length(trim(new.review_note)),0) < 5 then
          raise exception 'Indique el motivo del rechazo.';
        end if;
        new.approved_amount := null;
      end if;
      new.reviewer_id := auth.uid();
      new.reviewed_at := pg_catalog.now();
      v_event := case when new.review_status = 'approved' then 'approved' else 'rejected' end;
    else
      if row(new.scenario_id,new.user_id,new.source_type,new.document_number,new.document_date,new.tax_base,new.vat_rate,new.vat_amount,new.evidence_path,new.evidence_sha256)
         is distinct from
         row(old.scenario_id,old.user_id,old.source_type,old.document_number,old.document_date,old.tax_base,old.vat_rate,old.vat_amount,old.evidence_path,old.evidence_sha256)
      then
        raise exception 'Los datos de una evidencia registrada no se pueden sustituir; registre un nuevo documento.';
      end if;
      v_event := 'updated';
    end if;
    new.updated_at := pg_catalog.now();
    insert into public.preliquidation_vat_events(entry_id, actor_id, event_type, old_status, new_status, event_data)
    values (new.id, auth.uid(), v_event, old.review_status, new.review_status,
      jsonb_build_object('approved_amount',new.approved_amount,'review_note',new.review_note));
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_preliquidation_vat_audit on public.preliquidation_vat_entries;
create trigger trg_preliquidation_vat_audit
before insert or update on public.preliquidation_vat_entries
for each row execute function public.preliquidation_vat_audit();

create or replace function public.preliquidation_vat_events_immutable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'El historial de auditoría es inmutable.';
end;
$$;
drop trigger if exists trg_preliquidation_vat_events_immutable on public.preliquidation_vat_events;
create trigger trg_preliquidation_vat_events_immutable
before update or delete on public.preliquidation_vat_events
for each row execute function public.preliquidation_vat_events_immutable();

drop policy if exists preliq_vat_evidence_select on storage.objects;
create policy preliq_vat_evidence_select
on storage.objects for select to authenticated
using (
  bucket_id = 'preliquidacion-privada'
  and name ~ '^iva/[0-9a-fA-F-]{36}/[^/]+$'
  and (
    public.preliquidation_owner_access()
    or (
      public.preliquidation_access()
      and exists (
        select 1 from public.preliquidation_scenarios s
        where s.id::text = split_part(name,'/',2)
          and s.user_id = auth.uid()
      )
    )
  )
);

drop policy if exists preliq_vat_evidence_insert on storage.objects;
create policy preliq_vat_evidence_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'preliquidacion-privada'
  and name ~ '^iva/[0-9a-fA-F-]{36}/[^/]+$'
  and public.preliquidation_access()
  and exists (
    select 1 from public.preliquidation_scenarios s
    where s.id::text = split_part(name,'/',2)
      and (s.user_id = auth.uid() or public.preliquidation_owner_access())
  )
);

drop policy if exists preliq_vat_evidence_delete on storage.objects;
create policy preliq_vat_evidence_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'preliquidacion-privada'
  and name ~ '^iva/[0-9a-fA-F-]{36}/[^/]+$'
  and public.preliquidation_owner_access()
);
