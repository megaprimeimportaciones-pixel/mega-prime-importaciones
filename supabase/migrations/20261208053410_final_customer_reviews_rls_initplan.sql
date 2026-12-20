
drop policy if exists customer_reviews_public_and_staff_read on public.customer_reviews;
create policy customer_reviews_public_and_staff_read
on public.customer_reviews for select to anon, authenticated
using (
  status = 'approved'
  or ((select auth.uid()) is not null and (select public.can_manage('manage_posts')))
);
