
CREATE INDEX IF NOT EXISTS calculator_settings_updated_by_idx
  ON public.calculator_settings (updated_by);
CREATE INDEX IF NOT EXISTS customer_reviews_moderated_by_idx
  ON public.customer_reviews (moderated_by);
CREATE INDEX IF NOT EXISTS import_estimate_retention_settings_updated_by_idx
  ON public.import_estimate_retention_settings (updated_by);
CREATE INDEX IF NOT EXISTS trade_agreement_versions_created_by_idx
  ON public.trade_agreement_versions (created_by);
CREATE INDEX IF NOT EXISTS trade_agreement_versions_published_by_idx
  ON public.trade_agreement_versions (published_by);
CREATE INDEX IF NOT EXISTS trade_agreement_versions_reviewed_by_idx
  ON public.trade_agreement_versions (reviewed_by);
CREATE INDEX IF NOT EXISTS trade_agreements_active_version_id_idx
  ON public.trade_agreements (active_version_id);
CREATE INDEX IF NOT EXISTS trade_agreements_created_by_idx
  ON public.trade_agreements (created_by);
