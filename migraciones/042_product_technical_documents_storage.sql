-- Fichas técnicas PDF de productos y apartados corporativos.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types,versioning_status)
values ('product-documents','product-documents',true,10485760,array['application/pdf'],'DISABLED')
on conflict (id) do update set public=true,file_size_limit=10485760,allowed_mime_types=array['application/pdf'],versioning_status='DISABLED';

drop policy if exists product_documents_staff_insert on storage.objects;
create policy product_documents_staff_insert on storage.objects for insert to authenticated
with check (bucket_id='product-documents' and can_manage('upload_media'));
drop policy if exists product_documents_staff_update on storage.objects;
create policy product_documents_staff_update on storage.objects for update to authenticated
using (bucket_id='product-documents' and can_manage('upload_media'))
with check (bucket_id='product-documents' and can_manage('upload_media'));
drop policy if exists product_documents_staff_select on storage.objects;
create policy product_documents_staff_select on storage.objects for select to authenticated
using (bucket_id='product-documents' and can_manage('upload_media'));
drop policy if exists product_documents_staff_delete on storage.objects;
create policy product_documents_staff_delete on storage.objects for delete to authenticated
using (bucket_id='product-documents' and can_manage('upload_media'));

create or replace function public.find_referenced_product_document_objects(p_object_names text[])
returns text[] language sql stable security definer set search_path=pg_catalog,public
as $function$
 select coalesce(array_agg(distinct n),array[]::text[])
 from public.content c
 cross join unnest(coalesce(p_object_names,array[]::text[])) as n
 where to_jsonb(c.config)::text like '%'||n||'%';
$function$;
revoke all on function public.find_referenced_product_document_objects(text[]) from public,anon,authenticated;
grant execute on function public.find_referenced_product_document_objects(text[]) to service_role;
