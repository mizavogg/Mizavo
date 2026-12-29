-- Mizavo migration 60 (Dec 29, 2026): new streamers start on Mixed instead of Fact or Fake.
-- A channel's saved settings win over the page, so the default has to change here as well as on the page.
-- Channels that have never played and are still on the exact old default move too. Starting a game saves
-- that streamer's own pick, so anyone who has played keeps the game they last chose.
alter table public.channels alter column settings
  set default '{"mode":"mix","rounds":5,"seconds":30,"blind":true}'::jsonb;

update public.channels c set settings = c.settings || '{"mode":"mix"}'::jsonb
where c.settings = '{"mode":"ff","rounds":5,"seconds":30,"blind":true}'::jsonb
  and not exists (select 1 from public.sessions s where s.channel_id = c.id);
