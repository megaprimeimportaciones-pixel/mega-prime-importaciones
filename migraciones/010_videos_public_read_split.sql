-- Separa la lectura pública de videos de la verificación de permisos del equipo.
-- La política anterior invocaba staff_role() también para anon, pero esa función
-- está correctamente restringida a authenticated; por eso las lecturas públicas daban 401.
drop policy if exists videos_read on public.videos;
drop policy if exists videos_public_read on public.videos;
drop policy if exists videos_authenticated_read on public.videos;

create policy videos_public_read
on public.videos
for select
to anon
using (published = true);

create policy videos_authenticated_read
on public.videos
for select
to authenticated
using (published = true or staff_role() is not null);
