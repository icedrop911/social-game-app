create table if not exists public.community_registration_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists community_registration_attempts_ip_created_idx
  on public.community_registration_attempts (ip_hash, created_at desc);
alter table public.community_registration_attempts enable row level security;
revoke all on table public.community_registration_attempts from anon, authenticated;
grant all on table public.community_registration_attempts to service_role;
