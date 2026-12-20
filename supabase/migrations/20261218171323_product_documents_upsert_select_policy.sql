drop policy if exists product_documents_staff_select on storage.objects;
create policy product_documents_staff_select on storage.objects
for select to authenticated
using (bucket_id='product-documents' and can_manage('upload_media'));