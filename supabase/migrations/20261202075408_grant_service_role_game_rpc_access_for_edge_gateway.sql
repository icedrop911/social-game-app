grant execute on function private.create_game_room(text,text,text,text,text,text,text) to service_role;
grant execute on function private.expire_stale_game_rooms() to service_role;
grant execute on function private.game_room_action(text,text,text,text,text,jsonb) to service_role;
grant execute on function private.get_room_snapshot(text,text,text) to service_role;
grant execute on function private.join_game_room(text,text,text,text) to service_role;
grant execute on function private.verify_game_age(text,date) to service_role;

grant execute on function public.create_game_room(text,text,text,text,text,text,text) to service_role;
grant execute on function public.expire_stale_game_rooms() to service_role;
grant execute on function public.game_room_action(text,text,text,text,text,jsonb) to service_role;
grant execute on function public.get_room_snapshot(text,text,text) to service_role;
grant execute on function public.join_game_room(text,text,text,text) to service_role;
grant execute on function public.verify_game_age(text,date) to service_role;