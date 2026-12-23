-- Mizavo migration 58 (Dec 23, 2026): new streamers really start on 5 rounds, 30 seconds each.
-- Decided Nov 10, but only the page's own defaults were changed then: this column default (from Nov 5) still said
-- 10 rounds of 15 seconds, and a channel's saved settings win over the page. Channels still on exactly the old
-- pair move too; any other pick a streamer made stays.
alter table public.channels alter column settings
  set default '{"mode":"ff","rounds":5,"seconds":30,"blind":true}'::jsonb;

update public.channels set settings = settings || '{"rounds":5,"seconds":30}'::jsonb
where settings ->> 'rounds' = '10' and settings ->> 'seconds' = '15';
