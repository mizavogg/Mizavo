-- Migration 54: streamers pick a difficulty; questions spread out; Mixed alternates modes; no lightning
--
-- Decided Dec 10, 2026 (Aiden):
--   * A Difficulty choice next to rounds and seconds: Easy, Intermediate, Hard or Mix (default Mix).
--     Intermediate is the database's "medium" (difficulty 2). Mix keeps the 30/40/30 balance.
--   * When a difficulty runs out of new questions for the channel, the game fills in from the
--     nearest difficulty (easy -> medium -> hard, hard -> medium -> easy, medium -> easy -> hard)
--     and says how many it filled. No question ever repeats for a channel.
--   * Questions are no longer sorted easy -> hard. Each difficulty is spread evenly through the game.
--   * Mixed mode alternates Fact or Fake and Odd One Out (half each, the odd extra round goes to
--     Fact or Fake), instead of a random run of the same mode.
--   * Lightning rounds are removed from every mode (stream delay makes them unplayable).
--     p_lightning is still accepted so an open old page can start a game, but it is ignored.
--     Old games keep their lightning_at, so they still resume and score the same.

-- 1. remember the difficulty on the game and in the channel's settings --------------------------------
alter table public.sessions add column difficulty text not null default 'mix'
  check (difficulty in ('easy', 'medium', 'hard', 'mix'));
comment on column public.sessions.difficulty is 'Difficulty the streamer picked: easy, medium (shown as Intermediate), hard, or mix (30/40/30).';

alter table public.channels drop constraint settings_valid;
alter table public.channels add constraint settings_valid check (
  jsonb_typeof(settings) = 'object'
  and settings - array['mode', 'rounds', 'seconds', 'blind', 'double', 'lightning', 'categories', 'difficulty'] = '{}'::jsonb
  and (not settings ? 'mode'       or settings ->> 'mode'    in ('ff', 'ooo', 'mix'))
  and (not settings ? 'rounds'     or settings ->> 'rounds'  in ('5', '10', '15', '20'))
  and (not settings ? 'seconds'    or settings ->> 'seconds' in ('10', '15', '20', '30'))
  and (not settings ? 'blind'      or jsonb_typeof(settings -> 'blind') = 'boolean')
  and (not settings ? 'double'     or jsonb_typeof(settings -> 'double') = 'boolean')
  and (not settings ? 'lightning'  or jsonb_typeof(settings -> 'lightning') = 'boolean')
  and (not settings ? 'categories' or jsonb_typeof(settings -> 'categories') = 'array')
  and (not settings ? 'difficulty' or settings ->> 'difficulty' in ('easy', 'medium', 'hard', 'mix')));

-- a game's difficulty is fixed once written, like its other settings
create or replace function private.sessions_guard_update() returns trigger
language plpgsql set search_path to '' as $function$
begin
  if (new.id, new.channel_id, new.play_date, new.game_number, new.seed,
      new.mode, new.rounds, new.seconds, new.blind, new.is_test, new.started_at,
      new.double_final, new.lightning_at, new.difficulty)
     is distinct from
     (old.id, old.channel_id, old.play_date, old.game_number, old.seed,
      old.mode, old.rounds, old.seconds, old.blind, old.is_test, old.started_at,
      old.double_final, old.lightning_at, old.difficulty) then
    raise exception 'session %: only status and finished_at can change', old.id;
  end if;
  if old.status <> 'active' and new.status is distinct from old.status then
    raise exception 'session % is already %, it cannot be reopened or changed', old.id, old.status;
  end if;
  if old.status <> 'active' and new.finished_at is distinct from old.finished_at then
    raise exception 'session % is already %, its end time is final', old.id, old.status;
  end if;
  return new;
end;
$function$;

-- 2. start_game with difficulty (replaces migration 32's version) --------------------------------------
drop function public.start_game(text, int, int, boolean, boolean, boolean, boolean, text[]);

create function public.start_game(p_mode text, p_rounds integer, p_seconds integer, p_blind boolean,
                                  p_test boolean default false, p_double boolean default true,
                                  p_lightning boolean default false, p_categories text[] default null,
                                  p_difficulty text default 'mix')
returns jsonb
language plpgsql security definer set search_path to '' as $function$
declare
  v_ch     text := private.my_channel();
  v_date   date := private.today_utc();
  v_cats   text[] := private.clean_categories(p_categories);   -- null = all
  v_diff   text := coalesce(p_difficulty, 'mix');
  v_game   int;
  v_seed   bigint;
  v_sid    uuid;
  v_filled int := 0;              -- rounds filled from other categories
  v_dfill  int := 0;              -- rounds filled from another difficulty
  v_nmode  int;
  m        text;
  d        int;
  fd       int;
  v_n      int;
  v_need   int;
  pass     int;
  got      int;
  r        record;
  ids     uuid[] := '{}';
  keys    text[] := '{}';
  cats    text[] := '{}';
  diffs   int[]  := '{}';
  modes   text[] := '{}';
  hashes  text[] := '{}';
  ord_ff  int[];
  ord_ooo int[];
  ord     int[] := '{}';
  a int; b int;
  turn_ff boolean;
  i int; j int; k2 int; tmp int;
begin
  if p_mode not in ('ff', 'ooo', 'mix') or p_rounds not in (5, 10, 15, 20)
     or p_seconds not in (10, 15, 20, 30) or p_blind is null or p_test is null
     or p_double is null or v_diff not in ('easy', 'medium', 'hard', 'mix') then
    raise exception 'bad_settings: mode, rounds, seconds, difficulty or a switch is not a valid option';
  end if;

  if exists (select 1 from public.sessions s where s.channel_id = v_ch and s.status = 'active') then
    raise exception 'game_in_progress: finish or abandon the current game first';
  end if;

  select coalesce(max(s.game_number), 0) + 1 into v_game
  from public.sessions s where s.channel_id = v_ch and s.play_date = v_date;

  v_seed := hashtextextended(v_ch || ':' || v_date::text || ':' || v_game::text, 0);

  -- for each question type in the game, then each difficulty: how many rounds, and where to look
  foreach m in array case p_mode when 'mix' then array['ff', 'ooo'] else array[p_mode] end loop
    v_nmode := case when p_mode <> 'mix' then p_rounds
                    when m = 'ff' then ceil(p_rounds / 2.0)::int
                    else floor(p_rounds / 2.0)::int end;
    for d in 1..3 loop
      v_need := case
        when v_diff = 'mix' then
          case d when 1 then round(v_nmode * 0.3)::int
                 when 3 then floor(v_nmode * 0.3)::int
                 else v_nmode - round(v_nmode * 0.3)::int - floor(v_nmode * 0.3)::int end
        when d = case v_diff when 'easy' then 1 when 'medium' then 2 else 3 end then v_nmode
        else 0 end;
      continue when v_need = 0;
      got := 0;

      -- the asked difficulty first, then the nearest ones
      foreach fd in array case d when 1 then array[1, 2, 3] when 2 then array[2, 1, 3] else array[3, 2, 1] end loop
        exit when got = v_need;
        -- four passes per difficulty:
        --   1 = today's pool, picked categories   2 = whole bank, picked categories
        --   3 = today's pool, other categories    4 = whole bank, other categories (fillers)
        for pass in 1..4 loop
          exit when got = v_need;
          for r in
            select q.id, q.fact_key, q.category, md5(v_seed::text || q.id::text) as h
            from public.questions q
            where q.status = 'approved' and q.difficulty = fd and q.mode = m
              and not (q.id = any(ids))
              and (exists (select 1 from public.daily_pools p where p.pool_date = v_date and p.question_id = q.id))
                  = (pass in (1, 3))
              and (v_cats is null or q.category = any(v_cats)) = (pass in (1, 2))
              and not exists (select 1 from public.channel_seen s
                              where s.channel_id = v_ch and (s.question_id = q.id or s.fact_key = q.fact_key))
            order by case when pass in (1, 3) then 0 else q.times_used end, md5(v_seed::text || q.id::text)
          loop
            exit when got = v_need;
            continue when r.fact_key = any(keys);
            ids := ids || r.id; keys := keys || r.fact_key; cats := cats || r.category;
            diffs := diffs || fd; modes := modes || m; hashes := hashes || r.h;
            got := got + 1;
            if pass >= 3 then v_filled := v_filled + 1; end if;
            if fd <> d then v_dfill := v_dfill + 1; end if;
          end loop;
        end loop;
      end loop;

      if got < v_need then
        raise exception 'not_enough_questions: only % new questions left for this game type, % needed',
          got, v_need;
      end if;
    end loop;
  end loop;

  -- spread each difficulty evenly through the game: the k-th of n questions of a difficulty sits near
  -- position (k - 0.5) / n, so easy, medium and hard take turns instead of coming in blocks
  select array_agg(t.k order by t.pos, t.h) into ord_ff from (
    select u.k, u.h, (row_number() over (partition by u.d order by u.h) - 0.5)::float8
                     / count(*) over (partition by u.d) as pos
    from unnest(diffs, modes, hashes) with ordinality as u(d, m, h, k) where u.m = 'ff') t;
  select array_agg(t.k order by t.pos, t.h) into ord_ooo from (
    select u.k, u.h, (row_number() over (partition by u.d order by u.h) - 0.5)::float8
                     / count(*) over (partition by u.d) as pos
    from unnest(diffs, modes, hashes) with ordinality as u(d, m, h, k) where u.m = 'ooo') t;
  ord_ff := coalesce(ord_ff, '{}'); ord_ooo := coalesce(ord_ooo, '{}');

  -- Mixed alternates the two types; the type with the extra round (or a coin flip) goes first
  a := 1; b := 1;
  turn_ff := cardinality(ord_ff) > cardinality(ord_ooo)
             or (cardinality(ord_ff) = cardinality(ord_ooo) and v_seed % 2 = 0);
  while a <= cardinality(ord_ff) or b <= cardinality(ord_ooo) loop
    if (turn_ff and a <= cardinality(ord_ff)) or b > cardinality(ord_ooo) then
      ord := ord || ord_ff[a]; a := a + 1;
    else
      ord := ord || ord_ooo[b]; b := b + 1;
    end if;
    turn_ff := not turn_ff;
  end loop;

  -- no two questions from the same category back to back: swap with a later question of the same type,
  -- the same difficulty if possible
  for i in 2..array_length(ord, 1) loop
    if cats[ord[i]] = cats[ord[i - 1]] then
      j := null;
      for k2 in i + 1 .. array_length(ord, 1) loop
        if cats[ord[k2]] <> cats[ord[i - 1]] and modes[ord[k2]] = modes[ord[i]] then
          if diffs[ord[k2]] = diffs[ord[i]] then j := k2; exit; end if;
          if j is null then j := k2; end if;
        end if;
      end loop;
      if j is not null then tmp := ord[i]; ord[i] := ord[j]; ord[j] := tmp; end if;
    end if;
  end loop;

  insert into public.sessions (channel_id, play_date, game_number, seed, mode, rounds, seconds, blind, is_test,
                               double_final, lightning_at, categories, difficulty)
  values (v_ch, v_date, v_game, v_seed, p_mode, p_rounds, p_seconds, p_blind, p_test, p_double, null, v_cats, v_diff)
  returning id into v_sid;

  for i in 1..array_length(ord, 1) loop
    insert into public.session_rounds (session_id, idx, question_id, option_order, seconds, weight)
    values (
      v_sid, i, ids[ord[i]],
      case when modes[ord[i]] = 'ooo' then
        (select array_agg(k::smallint order by md5(v_seed::text || ids[ord[i]]::text || k::text))
         from generate_series(0, 3) as k)
      end,
      null,
      case when p_double and i = p_rounds then 2 else 1 end
    );
  end loop;

  update public.channels
  set settings = jsonb_strip_nulls(jsonb_build_object(
        'mode', p_mode, 'rounds', p_rounds, 'seconds', p_seconds, 'blind', p_blind,
        'double', p_double, 'categories', to_jsonb(v_cats), 'difficulty', v_diff))
  where id = v_ch;

  return jsonb_strip_nulls(jsonb_build_object(
    'session_id', v_sid, 'game_number', v_game, 'mode', p_mode,
    'rounds', p_rounds, 'seconds', p_seconds, 'blind', p_blind,
    'is_test', p_test, 'double_final', p_double, 'lightning_at', null,
    'categories', to_jsonb(v_cats), 'filled_from_other', v_filled,
    'difficulty', v_diff, 'filled_from_difficulty', v_dfill));
end;
$function$;

revoke execute on function public.start_game(text, int, int, boolean, boolean, boolean, boolean, text[], text) from public, anon;
grant execute on function public.start_game(text, int, int, boolean, boolean, boolean, boolean, text[], text) to authenticated;
