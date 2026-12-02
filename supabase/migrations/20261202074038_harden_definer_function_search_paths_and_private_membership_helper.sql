create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

alter function public.community_is_conversation_member(uuid) set schema private;
alter function private.community_is_conversation_member(uuid) set search_path = '';
revoke all on function private.community_is_conversation_member(uuid) from public, anon, authenticated;
grant execute on function private.community_is_conversation_member(uuid) to authenticated;

alter function public.create_game_room(text,text,text,text,text,text,text) set search_path = '';
alter function public.expire_stale_game_rooms() set search_path = '';
alter function public.game_room_action(text,text,text,text,text,jsonb) set search_path = '';
alter function public.get_room_snapshot(text,text,text) set search_path = '';
alter function public.join_game_room(text,text,text,text) set search_path = '';
alter function public.verify_game_age(text,date) set search_path = '';
alter function public.community_start_dm(uuid) set search_path = '';

notify pgrst, 'reload schema';
