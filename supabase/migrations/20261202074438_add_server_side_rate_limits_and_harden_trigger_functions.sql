create table if not exists private.rate_limit_events (
  id bigint generated always as identity primary key,
  action text not null,
  actor text not null,
  occurred_at timestamptz not null default pg_catalog.now()
);
create index if not exists rate_limit_events_lookup_idx
  on private.rate_limit_events(action, actor, occurred_at desc);
revoke all on private.rate_limit_events from public, anon, authenticated;

create or replace function private.enforce_rate_limit(
  p_action text, p_actor text, p_max_events integer, p_window interval
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare event_count integer;
begin
  if p_actor is null or length(p_actor) = 0 then
    raise exception 'Rate limit identity unavailable';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_action || ':' || p_actor, 0)
  );
  delete from private.rate_limit_events
   where occurred_at < pg_catalog.now() - interval '24 hours';
  select count(*) into event_count
    from private.rate_limit_events
   where action = p_action and actor = p_actor
     and occurred_at >= pg_catalog.now() - p_window;
  if event_count >= p_max_events then
    raise exception 'Too many requests. Please wait and try again.';
  end if;
  insert into private.rate_limit_events(action, actor) values (p_action, p_actor);
end;
$$;
revoke all on function private.enforce_rate_limit(text,text,integer,interval) from public, anon, authenticated;

create or replace function private.enforce_community_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare uid text;
begin
  uid := auth.uid()::text;
  if uid is null then
    raise exception 'Sign in is required';
  end if;
  case tg_table_name
    when 'community_messages' then perform private.enforce_rate_limit('community_message',uid,8,interval '1 minute');
    when 'community_friend_requests' then perform private.enforce_rate_limit('friend_request',uid,5,interval '1 hour');
    when 'community_posts' then perform private.enforce_rate_limit('community_post',uid,5,interval '1 hour');
    when 'community_replies' then perform private.enforce_rate_limit('community_reply',uid,15,interval '1 hour');
    when 'community_reports' then perform private.enforce_rate_limit('community_report',uid,5,interval '1 hour');
    when 'community_contact_shares' then perform private.enforce_rate_limit('contact_share',uid,20,interval '1 hour');
    else raise exception 'Rate limit not configured for this action';
  end case;
  return new;
end;
$$;
revoke all on function private.enforce_community_rate_limit() from public, anon, authenticated;

create trigger community_messages_rate_limit before insert on public.community_messages
for each row execute function private.enforce_community_rate_limit();
create trigger community_friend_requests_rate_limit before insert on public.community_friend_requests
for each row execute function private.enforce_community_rate_limit();
create trigger community_posts_rate_limit before insert on public.community_posts
for each row execute function private.enforce_community_rate_limit();
create trigger community_replies_rate_limit before insert on public.community_replies
for each row execute function private.enforce_community_rate_limit();
create trigger community_reports_rate_limit before insert on public.community_reports
for each row execute function private.enforce_community_rate_limit();
create trigger community_contact_shares_rate_limit before insert on public.community_contact_shares
for each row execute function private.enforce_community_rate_limit();

create or replace function private.enforce_game_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare actor text;
begin
  actor := coalesce(auth.uid()::text, to_jsonb(new)->>'client_id',
                    to_jsonb(new)->>'host_client_id',
                    to_jsonb(new)->>'reporter_client_id');
  case tg_table_name
    when 'rooms' then perform private.enforce_rate_limit('game_room_create',actor,5,interval '10 minutes');
    when 'players' then perform private.enforce_rate_limit('game_room_join',actor,12,interval '5 minutes');
    when 'votes' then perform private.enforce_rate_limit('game_vote',actor,30,interval '1 minute');
    when 'prompt_reports' then perform private.enforce_rate_limit('game_prompt_report',actor,3,interval '1 hour');
    else raise exception 'Rate limit not configured for this action';
  end case;
  return new;
end;
$$;
revoke all on function private.enforce_game_rate_limit() from public, anon, authenticated;

create trigger rooms_rate_limit before insert on public.rooms
for each row execute function private.enforce_game_rate_limit();
create trigger players_rate_limit before insert on public.players
for each row execute function private.enforce_game_rate_limit();
create trigger votes_rate_limit before insert on public.votes
for each row execute function private.enforce_game_rate_limit();
create trigger prompt_reports_rate_limit before insert on public.prompt_reports
for each row execute function private.enforce_game_rate_limit();

alter function public.community_create_profile() set schema private;
create or replace function private.community_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare candidate text;
begin
  candidate := coalesce(
    nullif(pg_catalog.regexp_replace(coalesce(new.raw_user_meta_data->>'username',''),
      '[^A-Za-z0-9_]', '', 'g'), ''),
    'member_' || left(new.id::text,8)
  );
  if exists(select 1 from public.community_profiles p where lower(p.username)=lower(candidate)) then
    candidate := left(candidate,15) || '_' || left(new.id::text,8);
  end if;
  insert into public.community_profiles(id,username,display_name)
  values(new.id,candidate,coalesce(left(new.raw_user_meta_data->>'display_name',50),''))
  on conflict(id) do nothing;
  return new;
end;
$$;
revoke all on function private.community_create_profile() from public, anon, authenticated;

alter function public.touch_game_room_activity() set schema private;
create or replace function private.touch_game_room_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.rooms set updated_at = pg_catalog.now() where id = new.room_id;
  return new;
end;
$$;
revoke all on function private.touch_game_room_activity() from public, anon, authenticated;
