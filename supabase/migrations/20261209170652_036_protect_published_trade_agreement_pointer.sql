-- The active version pointer can only be changed by the guarded publish RPC.
revoke insert,update,delete on public.trade_agreements from authenticated;
grant insert(agreement_code,title,origin_country,origin_country_name,destination_country,calculation_method,description,created_by) on public.trade_agreements to authenticated;
grant update(title,origin_country_name,description,calculation_method,updated_at) on public.trade_agreements to authenticated;
