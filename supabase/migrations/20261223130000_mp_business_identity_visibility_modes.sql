alter table public.mp_business_identity_private add column if not exists visibility_mode text not null default 'discreet' check (visibility_mode in ('discreet','full','hidden'));
alter table public.mp_business_identity_public add column if not exists visibility_mode text not null default 'discreet' check (visibility_mode in ('discreet','full','hidden'));
update public.mp_business_identity_private set visibility_mode=case when public_visible then 'discreet' else 'hidden' end where id=1 and visibility_mode='discreet';
update public.mp_business_identity_public set visibility_mode=case when visible then 'discreet' else 'hidden' end where id=1 and visibility_mode='discreet';
create or replace function public.save_mp_business_identity_v2(p_legal_name text,p_trade_name text,p_activity_type text,p_public_visible boolean,p_visibility_mode text,p_meta_status text,p_document_paths jsonb)
returns timestamptz language plpgsql security invoker set search_path=pg_catalog,public,auth as $function$
declare v_updated timestamptz; v_visible boolean;
begin
 if not exists(select 1 from public.members m where m.id=(select auth.uid()) and m.active=true and m.role='owner') then raise insufficient_privilege using message='Solo el propietario puede administrar la identidad legal.'; end if;
 if coalesce(length(trim(p_legal_name)),0)=0 or coalesce(length(trim(p_trade_name)),0)=0 or coalesce(length(trim(p_activity_type)),0)=0 then raise check_violation using message='Completa el titular legal, el nombre comercial y la actividad.'; end if;
 if p_visibility_mode not in ('discreet','full','hidden') then raise check_violation using message='Modo de visibilidad no válido.'; end if;
 if p_meta_status not in ('pending','submitted','verified','rejected') then raise check_violation using message='Estado de verificación no válido.'; end if;
 if jsonb_typeof(coalesce(p_document_paths,'[]'::jsonb))<>'array' then raise check_violation using message='La lista de documentos no es válida.'; end if;
 v_visible:=p_visibility_mode<>'hidden';
 insert into public.mp_business_identity_private(id,legal_name,trade_name,entity_type,activity_type,public_visible,visibility_mode,meta_status,document_paths,updated_by,updated_at)
 values(1,trim(p_legal_name),trim(p_trade_name),'persona_natural',trim(p_activity_type),v_visible,p_visibility_mode,p_meta_status,coalesce(p_document_paths,'[]'::jsonb),(select auth.uid()),now())
 on conflict(id) do update set legal_name=excluded.legal_name,trade_name=excluded.trade_name,entity_type='persona_natural',activity_type=excluded.activity_type,public_visible=v_visible,visibility_mode=p_visibility_mode,meta_status=excluded.meta_status,document_paths=excluded.document_paths,updated_by=excluded.updated_by,updated_at=now()
 returning updated_at into v_updated;
 insert into public.mp_business_identity_public(id,legal_name,trade_name,activity_type,site_url,visible,visibility_mode,updated_at)
 values(1,trim(p_legal_name),trim(p_trade_name),trim(p_activity_type),'https://megaprimeimportaciones.com',v_visible,p_visibility_mode,now())
 on conflict(id) do update set legal_name=excluded.legal_name,trade_name=excluded.trade_name,activity_type=excluded.activity_type,site_url=excluded.site_url,visible=v_visible,visibility_mode=p_visibility_mode,updated_at=now();
 return v_updated;
end;$function$;
revoke all on function public.save_mp_business_identity_v2(text,text,text,boolean,text,text,jsonb) from public,anon;
grant execute on function public.save_mp_business_identity_v2(text,text,text,boolean,text,text,jsonb) to authenticated;
