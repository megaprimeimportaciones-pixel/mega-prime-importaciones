begin;

alter table public.videos add column if not exists media_kind text not null default 'video'
  check (media_kind in ('video','image'));
alter table public.videos add column if not exists sheet_url text
  check (sheet_url is null or (length(sheet_url) <= 2000 and sheet_url ~ '^https://[^[:space:]]+$'));
alter table public.posts add column if not exists sheet_url text
  check (sheet_url is null or (length(sheet_url) <= 2000 and sheet_url ~ '^https://[^[:space:]]+$'));

create table if not exists public.story_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  visitor uuid not null,
  author text not null check (length(author) between 1 and 80),
  body text not null check (length(body) between 1 and 1000),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists story_comments_visitor_date on public.story_comments(visitor,created_at);
create index if not exists story_comments_post_approved on public.story_comments(post_id,approved);
alter table public.story_comments enable row level security;

do $policies$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='story_comments' and policyname='comments_public'
  ) then
    create policy comments_public on public.story_comments for select to anon,authenticated
      using (approved and exists (
        select 1 from public.posts p where p.id=post_id and p.published
          and (p.expires_at is null or p.expires_at>now())
      ));
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='story_comments' and policyname='comments_staff'
  ) then
    create policy comments_staff on public.story_comments for all to authenticated
      using (public.can_manage('manage_posts')) with check (public.can_manage('manage_posts'));
  end if;
end
$policies$;

-- PostgREST requiere permiso sobre las columnas utilizadas en filtros.
grant select (id,post_id,author,body,approved,created_at) on public.story_comments to anon;
grant select,insert,update,delete on public.story_comments to authenticated;
grant all on public.story_comments to service_role;

create or replace function public.comment_on_story(story uuid,visitor_key uuid,author_name text,comment_text text)
returns void language plpgsql security definer set search_path='' as $function$
begin
  if visitor_key is null or not exists (
    select 1 from public.posts where id=story and published and (expires_at is null or expires_at>now())
  ) then raise exception 'Estado no disponible'; end if;
  if author_name is null or length(trim(author_name)) not between 1 and 80
    or comment_text is null or length(trim(comment_text)) not between 1 and 1000
  then raise exception 'Revisa el nombre y el comentario'; end if;
  perform pg_advisory_xact_lock(hashtext(visitor_key::text));
  if (select count(*) from public.story_comments where visitor=visitor_key and created_at>now()-interval '1 day')>=10
  then raise exception 'Has alcanzado el límite de comentarios de hoy'; end if;
  perform 1 from public.posts where id=story and published and (expires_at is null or expires_at>now()) for update;
  if not found then raise exception 'Estado no disponible'; end if;
  if (select count(*) from public.story_comments where post_id=story and not approved)>=100
  then raise exception 'Este estado tiene comentarios pendientes de revisión'; end if;
  insert into public.story_comments(post_id,visitor,author,body)
    values(story,visitor_key,trim(author_name),trim(comment_text));
end
$function$;
revoke all on function public.comment_on_story(uuid,uuid,text,text) from public;
grant execute on function public.comment_on_story(uuid,uuid,text,text) to anon,authenticated;

commit;
notify pgrst, 'reload schema';
