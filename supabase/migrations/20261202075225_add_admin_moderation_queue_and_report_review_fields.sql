alter table public.community_reports
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists resolution_note text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.community_reports'::regclass
      and conname='community_reports_status_check'
  ) then
    alter table public.community_reports
      add constraint community_reports_status_check
      check (status in ('open','reviewing','resolved','dismissed')) not valid;
  end if;
end
$$;
alter table public.community_reports validate constraint community_reports_status_check;
alter table public.community_reports
  add constraint community_reports_resolution_note_length
  check (char_length(resolution_note) <= 500) not valid;
alter table public.community_reports validate constraint community_reports_resolution_note_length;

create or replace function private.is_good_company_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((select auth.jwt())->'app_metadata'->>'role' = 'admin', false);
$$;
revoke all on function private.is_good_company_admin() from public, anon;
grant execute on function private.is_good_company_admin() to authenticated;

drop policy if exists "Admins can read all community reports" on public.community_reports;
create policy "Admins can read all community reports"
on public.community_reports for select to authenticated
using ((select private.is_good_company_admin()));

drop policy if exists "Admins can update community reports" on public.community_reports;
create policy "Admins can update community reports"
on public.community_reports for update to authenticated
using ((select private.is_good_company_admin()))
with check ((select private.is_good_company_admin()));

grant update on public.community_reports to authenticated;
notify pgrst, 'reload schema';