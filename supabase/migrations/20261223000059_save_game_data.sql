-- Mizavo migration 59 (Dec 23, 2026): save four things about each game for the data analysis project.
-- Nothing on screen changes, and nothing here can stop a game: each one is saved on the side.
--   1. session_rounds.difficulty   the question's difficulty when the game was made (a question's label can be changed later)
--   2. session_rounds.picked_at    when the streamer locked in their answer (same clock as shown_at and revealed_at)
--   3. sessions.viewers_start/_end how many people were watching on Twitch when the game started and ended
--   4. sessions.game_version       which version of the site the game was played on
-- Older games: 1 is filled in below. 2, 3 and 4 were never saved, so they stay empty.

begin;

alter table public.session_rounds
  add column difficulty smallint check (difficulty between 1 and 3),
  add column picked_at  timestamptz;
comment on column public.session_rounds.difficulty is 'The question''s difficulty when this game was made: 1 easy, 2 medium, 3 hard. questions.difficulty is today''s label.';
comment on column public.session_rounds.picked_at is 'When the streamer locked in. Null = no pick, or a game from before Dec 23, 2026.';

alter table public.sessions
  add column viewers_start integer check (viewers_start >= 0),
  add column viewers_end   integer check (viewers_end >= 0),
  add column game_version  text check (char_length(game_version) between 1 and 40);
comment on column public.sessions.viewers_start is 'Twitch''s live viewer count when the game started. Null = not live, a test game, or not known.';
comment on column public.sessions.viewers_end is 'Twitch''s live viewer count when the game ended. Null = not live or not known.';
comment on column public.sessions.game_version is 'Version of the site: the date and short id of its latest commit on GitHub.';

-- 1a. older rounds: today's label, except the 47 questions whose label changed on Dec 23, 2026 at 07:22:41 UTC.
--     Their old labels come from the "Level now" column of proposed-question-fixes-2026-12-23.xlsx.
--     The round guard refuses any change to a finished game, so it is off for this one step.
alter table public.session_rounds disable trigger session_rounds_validate;
update public.session_rounds r
set difficulty = coalesce(
      case when s.started_at < '2026-12-23 07:22:41+00' then o.was end,
      q.difficulty)
from public.sessions s, public.questions q
left join (values
  ('19fb0598-8e76-403c-bab5-9ece7add4230'::uuid, 1::smallint),
  ('25e9adaa-73e5-40e4-abae-0e7115451e56', 3),
  ('e33fbce0-85af-4d46-9af4-e57509bfaeb4', 2),
  ('83ce2e2a-97b5-4097-9f6e-08f143f4719b', 3),
  ('e8f167ed-3b76-41bc-89d2-f6eb1235a838', 3),
  ('02044fa9-7d5f-4451-b26b-3023d2615cdb', 3),
  ('4be4ec34-8c77-4ae2-95c0-2dbf7a102e0d', 1),
  ('b1ba26dd-c3d5-4bbf-91e2-cff9eeafbe79', 1),
  ('162ec858-82b4-44f7-98f6-581d8f9a26f4', 3),
  ('baadba3f-c736-40c9-8b99-5a0960d6441b', 2),
  ('be4eecad-6f50-40c5-b6b4-32efb3252467', 1),
  ('748cfe5f-2005-4cca-81e8-089c37f0b340', 1),
  ('2dbf8c20-ed20-49c6-894e-7bc046c388b6', 1),
  ('5c6e26a2-4792-4e02-87f0-05d286314021', 3),
  ('25787d78-a55a-40b9-9e24-3d0ee27bdf8b', 2),
  ('8bb42008-ad90-4461-babb-f13be41d7b0a', 3),
  ('0e5bff2c-2f88-46b8-ba79-3d69be7b2174', 3),
  ('1c1fcff4-b34d-409d-bfcb-9e3fa4238344', 3),
  ('7978ed9c-558a-4440-a32c-d1e714a01129', 3),
  ('a0688df2-8fe7-4c97-8fa9-adfb62e35ac5', 3),
  ('585afbe5-025f-47b6-b15e-7736b27b9554', 2),
  ('396867c0-fc77-455a-b69f-8f00ac77dd11', 3),
  ('70c0b302-98a5-4f4a-9f0d-cf1370c59465', 2),
  ('f63d8025-0d7d-4b60-ba6c-44ad8a54010b', 3),
  ('592c52f4-3cde-4fd3-9f17-ffc1b7932a9c', 1),
  ('d5c2e682-337b-4d3f-90a4-b18cb7654fb5', 3),
  ('4a638365-1d93-449d-94b5-13ea82fec99b', 2),
  ('eb4ba7d2-6339-4342-9bbf-1947e8f3da03', 1),
  ('290fc41e-c905-4a30-a742-c3eab5b7807d', 3),
  ('6edb70c6-7dcf-40cf-9e0f-cd24a963c1f9', 3),
  ('27b66a73-1f67-4459-937d-3b6d09c23053', 3),
  ('ae082405-ccfd-4085-97fe-bdd63f7c359a', 2),
  ('3181f9ca-70af-4551-8d5e-42a9d8ff891d', 2),
  ('f6aeaae7-bf7f-4d78-ae7a-cdb7f736667f', 1),
  ('5add8f8b-1157-4e24-9a5b-aa641f626f2d', 2),
  ('6c41be37-231d-480a-830f-59dc12123340', 3),
  ('cf120c51-a7ca-4f75-b0c3-ae59059d2763', 3),
  ('7f5f4828-cbd0-4bec-9648-eae3fac23417', 3),
  ('d439d120-a7db-491f-847d-dc338504e693', 3),
  ('61fe3834-e322-4256-9504-4c5295bf4b07', 3),
  ('1263e534-0a12-4f8c-a3eb-df8e064be14d', 3),
  ('408d24b8-cfd1-48bf-a743-dceaa73f0077', 2),
  ('e66808e7-e7ca-4bd9-b5bf-9e40d0711d01', 3),
  ('502af107-9328-455f-b19d-b7f0e9bbeadd', 1),
  ('a876da39-59ad-45ca-ad03-49baf2a77edf', 3),
  ('d3aa9eb9-653f-4090-81d0-e8931e8fe634', 3),
  ('9e7e80f2-200e-42eb-a6bb-bdcd79c52dc6', 3)
) as o(id, was) on o.id = q.id
where s.id = r.session_id and q.id = r.question_id;
alter table public.session_rounds enable trigger session_rounds_validate;

-- 1b. new rounds: copied from the question as the round is made, and fixed from then on
create function private.session_rounds_difficulty() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'INSERT' then
    select q.difficulty into new.difficulty from public.questions q where q.id = new.question_id;
  else
    new.difficulty := old.difficulty;
  end if;
  return new;
end $$;
revoke execute on function private.session_rounds_difficulty() from public, anon, authenticated;
create trigger session_rounds_difficulty before insert or update on public.session_rounds
  for each row execute function private.session_rounds_difficulty();

-- 2. the streamer locked in. Sent the moment they pick, so it is stamped with the server's clock.
--    Streamers can pick and reveal in the same second, so the pick may land just after the reveal: it still counts
--    for 10 seconds, stamped no later than the reveal. After a page reload mid-round, the newest pick counts.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('private.session_rounds_validate()'::regprocedure);
  n := replace(d, E'  if tg_op = ''UPDATE'' then\n', E'  if tg_op = ''UPDATE'' then\n'
    '    -- a pick time may arrive just after the reveal; nothing else on a revealed round can change (migration 59)\n'
    '    if old.revealed_at is not null and old.picked_at is null and new.picked_at between old.shown_at and old.revealed_at\n'
    '       and to_jsonb(new) - ''picked_at'' = to_jsonb(old) - ''picked_at'' then\n'
    '      return new;\n'
    '    end if;\n');
  if n = d then raise exception 'patch failed: session_rounds_validate'; end if;
  execute n;
end $patch$;

create function public.log_pick(p_session uuid, p_idx integer)
returns void language sql security definer set search_path to '' as $$
  update public.session_rounds r set picked_at = least(now(), r.revealed_at)   -- least() skips an empty revealed_at
  from public.sessions s
  where r.session_id = p_session and r.idx = p_idx
    and s.id = r.session_id and s.channel_id = private.my_channel()
    and r.shown_at is not null
    and ((r.revealed_at is null and s.status = 'active')
         or (r.picked_at is null and r.streamer_choice is not null and r.revealed_at > now() - interval '10 seconds'));
$$;

-- 4. the site says which version it is, once per game
create function public.log_game_version(p_session uuid, p_version text)
returns void language sql security definer set search_path to '' as $$
  update public.sessions s set game_version = left(p_version, 40)
  where s.id = p_session and s.channel_id = private.my_channel() and s.status = 'active' and s.game_version is null;
$$;

revoke all on function public.log_pick(uuid, integer), public.log_game_version(uuid, text) from public, anon, authenticated;
grant execute on function public.log_pick(uuid, integer), public.log_game_version(uuid, text) to authenticated;

commit;
