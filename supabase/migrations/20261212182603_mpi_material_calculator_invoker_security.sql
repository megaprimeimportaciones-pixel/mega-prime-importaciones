-- Run the material-calculator save RPC as the authenticated caller.
-- Existing RLS policies remain the final authorization boundary.
grant select on public.mpi_materiales_admin to authenticated;
grant update on public.mpi_materiales_config to authenticated;

create or replace function public.save_mpi_material_calculator(
  p_config jsonb,
  p_expected_revision bigint,
  p_prices jsonb,
  p_show_prices boolean,
  p_vat_rate numeric
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_revision bigint;
  v_user uuid := auth.uid();
begin
  if v_user is null or public.staff_role() is distinct from 'owner' then
    raise exception 'Solo el propietario puede publicar la configuración y los precios.'
      using errcode = '42501';
  end if;
  if jsonb_typeof(p_config) <> 'object' then
    raise exception 'La configuración debe ser un objeto JSON.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_prices) <> 'array' then
    raise exception 'La lista de precios debe ser un arreglo JSON.' using errcode = '22023';
  end if;
  if p_show_prices is null or p_vat_rate is null or p_vat_rate < 0 or p_vat_rate > 100 then
    raise exception 'Configuración de visibilidad o IVA inválida.' using errcode = '22023';
  end if;

  update public.mpi_materiales_config
     set config = p_config
   where id = 1
     and revision = p_expected_revision
   returning revision into v_revision;

  if v_revision is null then
    raise exception 'La configuración cambió en otra sesión. Recarga antes de publicar.'
      using errcode = '40001';
  end if;

  insert into public.mpi_material_prices(code, price, unit, public_visible, updated_at)
  select x.code, x.price, x.unit, p_show_prices, now()
    from jsonb_to_recordset(p_prices) as x(code text, price numeric, unit text)
  on conflict (code) do update
    set price = excluded.price,
        unit = excluded.unit,
        public_visible = excluded.public_visible,
        updated_at = now();

  insert into public.mpi_material_price_settings(id, show_prices, vat_rate, updated_at)
  values (1, p_show_prices, p_vat_rate, now())
  on conflict (id) do update
    set show_prices = excluded.show_prices,
        vat_rate = excluded.vat_rate,
        updated_at = now();

  return jsonb_build_object('revision', v_revision);
end;
$function$;

revoke all on function public.save_mpi_material_calculator(jsonb, bigint, jsonb, boolean, numeric) from public, anon;
grant execute on function public.save_mpi_material_calculator(jsonb, bigint, jsonb, boolean, numeric) to authenticated;
