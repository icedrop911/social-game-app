-- Public, room-scoped player identity for guest and signed-in players.
alter table public.players
  add column if not exists profile_avatar text not null default '🌟',
  add column if not exists country text not null default '',
  add column if not exists state text not null default '';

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
set search_path = public
as $$
declare room_uuid uuid;
begin
  if length(trim(coalesce(p_client_id,''))) not between 1 and 80 then
    raise exception 'Invalid player identity';
  end if;
  if length(trim(coalesce(p_player_token,''))) < 20 then
    raise exception 'Invalid player token';
  end if;
  if p_avatar not in ('🌟','🎮','🦊','🐼','🐯','🦁','🐸','🐻','🦄','🌈','⚡','🎧') then
    raise exception 'Choose one of the available profile pictures';
  end if;
  if char_length(coalesce(p_country,'')) > 60 or char_length(coalesce(p_state,'')) > 60 then
    raise exception 'Country and state must be 60 characters or fewer';
  end if;

  select id into room_uuid
  from public.rooms
  where code = upper(trim(p_code));

  if room_uuid is null then raise exception 'Room not found'; end if;
  if not exists (
    select 1 from public.room_player_secrets
    where room_id = room_uuid
      and client_id = p_client_id
      and player_token = p_player_token
  ) then raise exception 'Player session is not valid'; end if;

  update public.players
  set profile_avatar = p_avatar,
      country = trim(coalesce(p_country,'')),
      state = trim(coalesce(p_state,''))
  where room_id = room_uuid and client_id = p_client_id;

  if not found then raise exception 'Join this room first'; end if;
  return true;
end;
$$;

revoke all on function public.set_game_player_profile(text,text,text,text,text,text) from public;
grant execute on function public.set_game_player_profile(text,text,text,text,text,text) to anon, authenticated;

create or replace function public.get_room_snapshot(
  p_code text,
  p_client_id text,
  p_player_token text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare r public.rooms;
begin
  select * into r
  from public.rooms
  where code = upper(trim(p_code)) and status <> 'ended';

  if not found then
    select * into r from public.rooms where code = upper(trim(p_code));
    if not found then raise exception 'Room not found'; end if;
  end if;

  if length(trim(coalesce(p_client_id,''))) not between 1 and 80 then
    raise exception 'Invalid player identity';
  end if;
  if length(trim(coalesce(p_player_token,''))) < 20 then
    raise exception 'Invalid player token';
  end if;
  if not exists (
    select 1 from public.players
    where room_id = r.id and client_id = p_client_id
  ) then raise exception 'Join this room first'; end if;
  if not exists (
    select 1 from public.room_player_secrets
    where room_id = r.id and client_id = p_client_id
      and player_token = p_player_token
  ) then raise exception 'Player session is not valid. Rejoin the room.'; end if;

  return jsonb_build_object(
    'room', jsonb_build_object(
      'id',r.id,'code',r.code,'game_id',r.game_id,'mode',r.mode,
      'status',r.status,'prompt_index',r.prompt_index,
      'paused',r.paused,'adult_prompts',r.adult_prompts
    ),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'nickname',p.nickname,
        'client_id',p.client_id,
        'is_host',p.is_host,
        'is_ready',p.is_ready,
        'score',p.score,
        'avatar_url',cp.avatar_url,
        'profile_avatar',p.profile_avatar,
        'country',p.country,
        'state',p.state
      ) order by p.created_at),'[]'::jsonb)
      from public.players p
      left join public.community_profiles cp on cp.id = p.user_id
      where p.room_id = r.id
    ),
    'votes', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'round_index',v.round_index,
        'client_id',v.client_id,
        'choice',v.choice
      )),'[]'::jsonb)
      from public.votes v where v.room_id = r.id
    )
  );
end;
$$;

revoke all on function public.get_room_snapshot(text,text,text) from public;
grant execute on function public.get_room_snapshot(text,text,text) to anon, authenticated;
