-- Applied in production as 20261206014652_global_rls_performance_hardening.
-- These policy changes preserve the existing authorization predicates while allowing
-- PostgreSQL to evaluate auth helpers once per statement rather than once per row.

ALTER POLICY notifications_read ON public.chat_notifications
USING (
  (SELECT public.staff_role()) IS NOT NULL
  AND (user_id = (SELECT auth.uid()) OR (SELECT public.staff_role()) = 'owner')
);

ALTER POLICY thread_reply ON public.inquiry_messages
WITH CHECK ((SELECT public.can_manage('manage_inbox'::text)) AND actor = (SELECT auth.uid()));

ALTER POLICY member_read ON public.members
USING (id = (SELECT auth.uid()) OR (SELECT public.staff_role()) = 'owner');

ALTER POLICY module_registry_member_read ON public.module_registry
USING (EXISTS (SELECT 1 FROM public.members m WHERE m.id = (SELECT auth.uid()) AND m.active = true));

ALTER POLICY module_registry_owner_delete ON public.module_registry
USING (EXISTS (SELECT 1 FROM public.members m WHERE m.id = (SELECT auth.uid()) AND m.active = true AND m.role = 'owner'));

ALTER POLICY module_registry_owner_insert ON public.module_registry
WITH CHECK (EXISTS (SELECT 1 FROM public.members m WHERE m.id = (SELECT auth.uid()) AND m.active = true AND m.role = 'owner'));

ALTER POLICY module_registry_owner_update ON public.module_registry
USING (EXISTS (SELECT 1 FROM public.members m WHERE m.id = (SELECT auth.uid()) AND m.active = true AND m.role = 'owner'))
WITH CHECK (EXISTS (SELECT 1 FROM public.members m WHERE m.id = (SELECT auth.uid()) AND m.active = true AND m.role = 'owner'));

ALTER POLICY targets_staff ON public.notification_targets
USING (
  (SELECT public.can_manage('manage_inbox'::text))
  AND (user_id = (SELECT auth.uid()) OR (SELECT public.staff_role()) = 'owner')
)
WITH CHECK (
  (SELECT public.can_manage('manage_inbox'::text))
  AND (user_id = (SELECT auth.uid()) OR (SELECT public.staff_role()) = 'owner')
);

-- The SELECT policies already grant the same read access to active staff.
-- Separate write operations avoid redundant permissive SELECT policies.
DROP POLICY posts_write ON public.posts;
CREATE POLICY posts_insert ON public.posts FOR INSERT TO authenticated WITH CHECK (public.can_manage('manage_posts'::text));
CREATE POLICY posts_update ON public.posts FOR UPDATE TO authenticated USING (public.can_manage('manage_posts'::text)) WITH CHECK (public.can_manage('manage_posts'::text));
CREATE POLICY posts_delete ON public.posts FOR DELETE TO authenticated USING (public.can_manage('manage_posts'::text));

DROP POLICY comments_staff ON public.story_comments;
CREATE POLICY comments_staff_insert ON public.story_comments FOR INSERT TO authenticated WITH CHECK (public.can_manage('manage_posts'::text));
CREATE POLICY comments_staff_update ON public.story_comments FOR UPDATE TO authenticated USING (public.can_manage('manage_posts'::text)) WITH CHECK (public.can_manage('manage_posts'::text));
CREATE POLICY comments_staff_delete ON public.story_comments FOR DELETE TO authenticated USING (public.can_manage('manage_posts'::text));

DROP POLICY videos_manage ON public.videos;
CREATE POLICY videos_insert ON public.videos FOR INSERT TO authenticated WITH CHECK (public.can_manage('manage_videos'::text));
CREATE POLICY videos_update ON public.videos FOR UPDATE TO authenticated USING (public.can_manage('manage_videos'::text)) WITH CHECK (public.can_manage('manage_videos'::text));
CREATE POLICY videos_delete ON public.videos FOR DELETE TO authenticated USING (public.can_manage('manage_videos'::text));

CREATE INDEX IF NOT EXISTS blocked_sessions_user_id_idx ON public.blocked_sessions(user_id);
CREATE INDEX IF NOT EXISTS chat_notifications_user_id_idx ON public.chat_notifications(user_id);
CREATE INDEX IF NOT EXISTS inquiry_messages_actor_idx ON public.inquiry_messages(actor);
CREATE INDEX IF NOT EXISTS inquiry_messages_inquiry_id_idx ON public.inquiry_messages(inquiry_id);
CREATE INDEX IF NOT EXISTS recovery_challenges_user_id_idx ON public.recovery_challenges(user_id);
CREATE INDEX IF NOT EXISTS versions_actor_idx ON public.versions(actor);
