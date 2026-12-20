
DROP POLICY IF EXISTS customer_reviews_public_and_staff_read
  ON public.customer_reviews;

CREATE POLICY customer_reviews_anon_approved_read
  ON public.customer_reviews
  FOR SELECT
  TO anon
  USING (status = 'approved');

CREATE POLICY customer_reviews_authenticated_approved_or_staff_read
  ON public.customer_reviews
  FOR SELECT
  TO authenticated
  USING (
    status = 'approved'
    OR public.can_manage('manage_posts')
  );
