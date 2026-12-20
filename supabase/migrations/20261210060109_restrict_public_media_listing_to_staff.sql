drop policy if exists media_read on storage.objects;
create policy media_read on storage.objects
for select to authenticated
using (
  bucket_id = 'media'
  and public.can_manage('upload_media')
);