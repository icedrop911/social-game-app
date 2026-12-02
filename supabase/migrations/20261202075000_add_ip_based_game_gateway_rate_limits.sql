grant usage on schema private to service_role;
grant execute on function private.enforce_rate_limit(text,text,integer,interval) to service_role;

create or replace function public.enforce_game_ip_rate_limit(
  p_action text,
  p_actor_hash text,
  p_max_events integer,
  p_window_seconds integer
) returns void
language sql
security invoker
set search_path = ''
as $$
  select private.enforce_rate_limit(
    p_action,
    p_actor_hash,
    p_max_events,
    p_window_seconds * interval '1 second'
  );
$$;

revoke all on function public.enforce_game_ip_rate_limit(text,text,integer,integer) from public, anon, authenticated;
grant execute on function public.enforce_game_ip_rate_limit(text,text,integer,integer) to service_role;
notify pgrst, 'reload schema';