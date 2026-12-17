alter table public.trade_agreements add column if not exists calculation_method text not null default 'annual_schedule' check(calculation_method in ('annual_schedule','fixed_rate'));
alter table public.trade_agreement_rates add column if not exists fixed_preferential_rate numeric;
create or replace function public.publish_trade_agreement_version(p_version_id uuid,p_confirm_official_source boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.trade_agreement_versions%rowtype; previous_id uuid;
begin
 if auth.uid() is null or public.staff_role()<>'owner' then raise exception 'Solo el propietario puede publicar acuerdos comerciales.'; end if;
 if p_confirm_official_source is distinct from true then raise exception 'Confirma que verificaste el archivo y la fuente oficial.'; end if;
 select * into v from public.trade_agreement_versions where id=p_version_id for update;
 if not found then raise exception 'No existe esa versión.'; end if;
 if v.status<>'draft' then raise exception 'Solo se puede publicar una versión en borrador.'; end if;
 if v.source_storage_path is null or v.source_storage_path='' then raise exception 'Adjunta el archivo fuente oficial antes de publicar.'; end if;
 if v.source_url='' then raise exception 'Registra el enlace de la fuente oficial.'; end if;
 if v.total_rows=0 or v.valid_rows<>v.total_rows or v.invalid_rows<>0 then raise exception 'La versión contiene filas vacías o inválidas. Corrige la carga antes de publicar.'; end if;
 if not exists(select 1 from public.trade_agreement_rates where version_id=v.id) then raise exception 'La versión no contiene subpartidas.'; end if;
 select active_version_id into previous_id from public.trade_agreements where id=v.agreement_id for update;
 if previous_id is not null then update public.trade_agreement_versions set status='superseded' where id=previous_id and status='published'; end if;
 update public.trade_agreement_versions set status='published',source_verified=true,reviewed_by=auth.uid(),reviewed_at=now(),published_by=auth.uid(),published_at=now() where id=v.id;
 update public.trade_agreements set active_version_id=v.id,updated_at=now() where id=v.agreement_id;
 return jsonb_build_object('ok',true,'version_id',v.id,'previous_version_id',previous_id,'published_at',now());
end; $$;
revoke all on function public.publish_trade_agreement_version(uuid,boolean) from public,anon;
grant execute on function public.publish_trade_agreement_version(uuid,boolean) to authenticated;