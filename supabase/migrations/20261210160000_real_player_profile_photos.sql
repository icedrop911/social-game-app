-- Allow players to use a real profile photo in a room.
-- Photos are resized in the browser and stored as bounded JPEG data URLs.
create or replace function public.set_game_player_profile(
  p_code text,
  p_client_id text,
  p_player_token text,
  p_avatar text,
  p_country text default '',
  p_state text default ''
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare room_uuid uuid;
begin
  if length(trim(coalesce(p_client_id,''))) not between 1 and 80 then
    raise exception 'Invalid player identity';
  end if;
  if length(trim(coalesce(p_player_token,''))) < 20 then
    raise exception 'Invalid player token';
  end if;
  if coalesce(p_avatar,'') <> ''
     and p_avatar not in ('🌟','🎮','🦊','🐼','🐯','🦁','🐸','🐻','🦄','🌈','⚡','🎧')
     and not (
       length(p_avatar) <= 180000
       and p_avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
     ) then
    raise exception 'Upload a valid profile photo';
  end if;
  if char_length(coalesce(p_country,'')) > 60 or char_length(coalesce(p_state,'')) > 60 then
    raise exception 'Country and state must be 60 characters or fewer';
  end if;

  select id into room_uuid from public.rooms where code = upper(trim(p_code));
  if room_uuid is null then raise exception 'Room not found'; end if;
  if not exists (
    select 1 from public.room_player_secrets
    where room_id = room_uuid and client_id = p_client_id
      and player_token = p_player_token
  ) then raise exception 'Player session is not valid'; end if;

  update public.players
  set profile_avatar = coalesce(p_avatar,''),
      country = trim(coalesce(p_country,'')),
      state = trim(coalesce(p_state,''))
  where room_id = room_uuid and client_id = p_client_id;
  if not found then raise exception 'Join this room first'; end if;
  return true;
end;
$$;

revoke all on function public.set_game_player_profile(text,text,text,text,text,text) from public;
grant execute on function public.set_game_player_profile(text,text,text,text,text,text) to anon, authenticated;
