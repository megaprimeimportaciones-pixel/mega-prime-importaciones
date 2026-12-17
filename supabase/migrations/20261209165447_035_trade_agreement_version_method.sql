alter table public.trade_agreement_versions add column if not exists calculation_method text not null default 'annual_schedule' check(calculation_method in ('annual_schedule','fixed_rate'));
