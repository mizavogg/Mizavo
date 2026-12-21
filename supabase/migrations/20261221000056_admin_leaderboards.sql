-- Mizavo migration 56 (Dec 21, 2026): the hidden leaderboards, for the admin Analytics tab only.
--
-- "Top channels today" and "Top solo players" were hidden from the public leaderboard page on Dec 10, but the two
-- functions behind them could still be called by anyone who knew their names. This migration:
--   1. adds admin_leaderboards(), which only a Mizavo admin can use, with both boards plus who played the daily challenge
--   2. stops the public from calling the two hidden boards' own functions
--
-- To make the boards public again later, run:
--   grant execute on function public.get_top_channels_today(), public.get_top_solo() to anon, authenticated;

-- 1. the private boards ----------------------------------------------------------------------------
-- p_days: how far back the list of daily challenge plays goes, today included (1–365). The boards don't depend on it.
create or replace function public.admin_leaderboards(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare
  v_today date := private.today_utc();
  v_from  date := v_today - (least(greatest(coalesce(p_days, 30), 1), 365) - 1);
begin
  perform private.require_admin();
  return jsonb_build_object(
    -- same numbers and rules as the public versions, so nothing changes if a board goes public again
    'channels_today', public.get_top_channels_today(),
    'solo', public.get_top_solo(),
    -- one row per player per day, newest first, including challenges that were started but not finished
    'solo_plays', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'name', x.name, 'day', x.play_date, 'started_at', x.started_at, 'finished', x.finished_at is not null,
               'correct', x.correct, 'points', x.points) order by x.started_at desc), '[]'::jsonb)
      from (
        select coalesce(c.display_name, c.login, g.player_id) as name,
               g.play_date, g.started_at, g.finished_at, g.correct, g.points
        from public.solo_games g
        left join public.channels c on c.id = g.player_id
        where g.play_date between v_from and v_today
        order by g.started_at desc
        limit 100
      ) x));
end;
$$;
revoke execute on function public.admin_leaderboards(int) from public, anon;
grant execute on function public.admin_leaderboards(int) to authenticated;   -- require_admin() turns everyone else away

-- 2. close the public door -------------------------------------------------------------------------
revoke execute on function public.get_top_channels_today(), public.get_top_solo() from public, anon, authenticated;
