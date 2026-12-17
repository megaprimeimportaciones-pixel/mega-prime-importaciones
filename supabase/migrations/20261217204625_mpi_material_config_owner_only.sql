-- La edición de la configuración heredada de materiales es exclusiva del propietario.
-- El registro mpi_materiales_admin es una segunda condición, no una concesión de rol.
drop policy if exists mpi_materiales_edicion on public.mpi_materiales_config;
create policy mpi_materiales_edicion on public.mpi_materiales_config
  for update to authenticated
  using (
    (select public.staff_role()) = 'owner'
    and exists (
      select 1 from public.mpi_materiales_admin a
      where a.user_id = (select auth.uid())
    )
  )
  with check (
    id = 1
    and (select public.staff_role()) = 'owner'
    and exists (
      select 1 from public.mpi_materiales_admin a
      where a.user_id = (select auth.uid())
    )
  );
