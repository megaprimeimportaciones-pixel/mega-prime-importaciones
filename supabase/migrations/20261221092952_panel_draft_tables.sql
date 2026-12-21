-- Un registro privado por cuenta, rol y apartado, sin copias históricas.
-- Un token de edición evita que un equipo atrasado reemplace un cambio reciente.
create table private.panel_drafts(
 account uuid not null references public.members(id) on delete cascade,
 role_name text not null,
 scope text not null,
 token uuid not null,
 payload jsonb,
 files jsonb not null default '[]',
 updated_at timestamptz not null default now(),
 primary key(account,role_name,scope),
 check (payload is null or jsonb_typeof(payload)='object'),
 check (jsonb_typeof(files)='array')
);
-- La reserva sobrevive a la baja de la cuenta hasta retirar su objeto por API.
create table private.panel_draft_files(
 account uuid not null, digest text not null check (digest ~ '^[a-f0-9]{64}$'),
 bytes integer not null check (bytes between 1 and 20971520),
 scope text not null, role_name text not null, lease_until timestamptz not null,
 deleting_at timestamptz, primary key(account,digest)
);
alter table private.panel_drafts enable row level security;
alter table private.panel_draft_files enable row level security;
revoke all on private.panel_drafts,private.panel_draft_files from public,anon,authenticated,service_role;
grant usage on schema private to authenticated,service_role;

