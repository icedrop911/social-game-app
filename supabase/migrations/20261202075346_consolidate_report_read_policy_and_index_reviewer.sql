drop policy if exists "Users can submit and view their reports" on public.community_reports;
drop policy if exists "Admins can read all community reports" on public.community_reports;
create policy "Reporters and admins can read community reports"
on public.community_reports for select to authenticated
using (
  reporter_id = (select auth.uid())
  or (select private.is_good_company_admin())
);
create index if not exists community_reports_reviewed_by_idx
  on public.community_reports(reviewed_by);
notify pgrst, 'reload schema';