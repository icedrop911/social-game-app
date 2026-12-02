grant usage on schema private to anon, authenticated;

alter function public.create_game_room(text,text,text,text,text,text,text) set schema private;
alter function public.expire_stale_game_rooms() set schema private;
alter function public.game_room_action(text,text,text,text,text,jsonb) set schema private;
alter function public.get_room_snapshot(text,text,text) set schema private;
alter function public.join_game_room(text,text,text,text) set schema private;
alter function public.verify_game_age(text,date) set schema private;
alter function public.community_start_dm(uuid) set schema private;

alter function private.create_game_room(text,text,text,text,text,text,text) set search_path = '';
alter function private.expire_stale_game_rooms() set search_path = '';
alter function private.game_room_action(text,text,text,text,text,jsonb) set search_path = '';
alter function private.get_room_snapshot(text,text,text) set search_path = '';
alter function private.join_game_room(text,text,text,text) set search_path = '';
alter function private.verify_game_age(text,date) set search_path = '';
alter function private.community_start_dm(uuid) set search_path = '';
alter function private.community_is_conversation_member(uuid) set search_path = '';

revoke all on function private.create_game_room(text,text,text,text,text,text,text) from public;
revoke all on function private.expire_stale_game_rooms() from public;
revoke all on function private.game_room_action(text,text,text,text,text,jsonb) from public;
revoke all on function private.get_room_snapshot(text,text,text) from public;
revoke all on function private.join_game_room(text,text,text,text) from public;
revoke all on function private.verify_game_age(text,date) from public;
revoke all on function private.community_start_dm(uuid) from public;
revoke all on function private.community_is_conversation_member(uuid) from public;

grant execute on function private.create_game_room(text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function private.expire_stale_game_rooms() to anon, authenticated;
grant execute on function private.game_room_action(text,text,text,text,text,jsonb) to anon, authenticated;
grant execute on function private.get_room_snapshot(text,text,text) to anon, authenticated;
grant execute on function private.join_game_room(text,text,text,text) to anon, authenticated;
grant execute on function private.verify_game_age(text,date) to anon, authenticated;
grant execute on function private.community_start_dm(uuid) to authenticated;
grant execute on function private.community_is_conversation_member(uuid) to authenticated;

create or replace function public.create_game_room(p_code text,p_nickname text,p_client_id text,p_player_token text,p_host_token text,p_game_id text,p_mode text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.create_game_room($1,$2,$3,$4,$5,$6,$7);
$$;
create or replace function public.expire_stale_game_rooms()
returns integer language sql security invoker set search_path = '' as $$
  select private.expire_stale_game_rooms();
$$;
create or replace function public.game_room_action(p_code text,p_client_id text,p_player_token text,p_host_token text,p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.game_room_action($1,$2,$3,$4,$5,$6);
$$;
create or replace function public.get_room_snapshot(p_code text,p_client_id text,p_player_token text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.get_room_snapshot($1,$2,$3);
$$;
create or replace function public.join_game_room(p_code text,p_nickname text,p_client_id text,p_player_token text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.join_game_room($1,$2,$3,$4);
$$;
create or replace function public.verify_game_age(p_client_id text,p_date_of_birth date)
returns boolean language sql security invoker set search_path = '' as $$
  select private.verify_game_age($1,$2);
$$;
create or replace function public.community_start_dm(target_user uuid)
returns uuid language sql security invoker set search_path = '' as $$
  select private.community_start_dm($1);
$$;

revoke all on function public.create_game_room(text,text,text,text,text,text,text) from public;
revoke all on function public.expire_stale_game_rooms() from public;
revoke all on function public.game_room_action(text,text,text,text,text,jsonb) from public;
revoke all on function public.get_room_snapshot(text,text,text) from public;
revoke all on function public.join_game_room(text,text,text,text) from public;
revoke all on function public.verify_game_age(text,date) from public;
revoke all on function public.community_start_dm(uuid) from public;

grant execute on function public.create_game_room(text,text,text,text,text,text,text) to anon, authenticated;
grant execute on function public.expire_stale_game_rooms() to anon, authenticated;
grant execute on function public.game_room_action(text,text,text,text,text,jsonb) to anon, authenticated;
grant execute on function public.get_room_snapshot(text,text,text) to anon, authenticated;
grant execute on function public.join_game_room(text,text,text,text) to anon, authenticated;
grant execute on function public.verify_game_age(text,date) to anon, authenticated;
grant execute on function public.community_start_dm(uuid) to authenticated;

notify pgrst, 'reload schema';
