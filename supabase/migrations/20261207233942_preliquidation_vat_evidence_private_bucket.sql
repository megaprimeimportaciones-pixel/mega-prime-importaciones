
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values (
  'preliquidacion-evidencias',
  'preliquidacion-evidencias',
  false,
  12582912,
  array['application/pdf','application/xml','text/xml','image/jpeg','image/png']::text[]
)
on conflict (id) do update
set public=false,
    file_size_limit=excluded.file_size_limit,
    allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists preliq_vat_evidence_select on storage.objects;
drop policy if exists preliq_vat_evidence_insert on storage.objects;
drop policy if exists preliq_vat_evidence_delete on storage.objects;

create policy preliq_vat_evidence_select
on storage.objects for select to authenticated
using (
  bucket_id = 'preliquidacion-evidencias'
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

create policy preliq_vat_evidence_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'preliquidacion-evidencias'
  and name ~ '^iva/[0-9a-fA-F-]{36}/[^/]+$'
  and public.preliquidation_access()
  and exists (
    select 1 from public.preliquidation_scenarios s
    where s.id::text = split_part(name,'/',2)
      and (s.user_id = auth.uid() or public.preliquidation_owner_access())
  )
);

create policy preliq_vat_evidence_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'preliquidacion-evidencias'
  and name ~ '^iva/[0-9a-fA-F-]{36}/[^/]+$'
  and public.preliquidation_owner_access()
);
