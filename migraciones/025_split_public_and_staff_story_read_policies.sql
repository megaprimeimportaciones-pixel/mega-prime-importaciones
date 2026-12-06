-- Public pages read posts/comments with the anon role. staff_role() is
-- intentionally unavailable to anon, so public and staff SELECT rules
-- must be separate policies to avoid a permission error for public requests.
DROP POLICY IF EXISTS posts_read ON public.posts;
CREATE POLICY posts_public_read ON public.posts FOR SELECT TO anon
USING (published AND (expires_at IS NULL OR expires_at > now()));
CREATE POLICY posts_authenticated_read ON public.posts FOR SELECT TO authenticated
USING ((published AND (expires_at IS NULL OR expires_at > now())) OR public.staff_role() IS NOT NULL);

DROP POLICY IF EXISTS comments_public ON public.story_comments;
CREATE POLICY comments_public_read ON public.story_comments FOR SELECT TO anon
USING (approved AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id=story_comments.post_id AND p.published AND (p.expires_at IS NULL OR p.expires_at>now())));
CREATE POLICY comments_authenticated_read ON public.story_comments FOR SELECT TO authenticated
USING ((approved AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id=story_comments.post_id AND p.published AND (p.expires_at IS NULL OR p.expires_at>now()))) OR public.staff_role() IS NOT NULL);
