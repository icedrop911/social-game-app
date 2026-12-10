-- Allow visitors to participate in the public forum without creating accounts.
-- Private profiles, direct messages, contacts, friend requests and moderation remain authenticated.
alter table public.community_posts alter column author_id drop not null;
alter table public.community_replies alter column author_id drop not null;

grant select, insert on public.community_posts to anon;
grant select, insert on public.community_replies to anon;

drop policy if exists "Public visitors can read forum posts" on public.community_posts;
create policy "Public visitors can read forum posts"
on public.community_posts for select to anon using (true);

drop policy if exists "Guests can publish forum posts" on public.community_posts;
create policy "Guests can publish forum posts"
on public.community_posts for insert to anon
with check (author_id is null);

drop policy if exists "Public visitors can read forum replies" on public.community_replies;
create policy "Public visitors can read forum replies"
on public.community_replies for select to anon using (true);

drop policy if exists "Guests can publish forum replies" on public.community_replies;
create policy "Guests can publish forum replies"
on public.community_replies for insert to anon
with check (author_id is null);
