-- Mizavo migration 61 (Dec 30, 2026): guests can play TODAY's daily challenge without logging in.
-- Before, guests only got yesterday's set (migrations 27 and 35). Still nothing a guest does is saved.
--
-- Only adds things, so it's safe to run while the old site is live:
--   * guest_round / guest_answer get a second version that also takes the day being played. The page picks the day
--     once, at the start, so a guest who starts at 11:58 pm finishes the same 10 questions after midnight.
--     Only today and yesterday are allowed: never a future day.
--   * The old versions (no day, always yesterday's) stay for pages that were already open. They can go later.
--   * solo_info gains guest_today: is today's set ready for guests?

create or replace function private.guest_day_check(p_date date) returns void
language plpgsql stable set search_path to '' as $$
begin
  if p_date is null or p_date not between private.today_utc() - 1 and private.today_utc() then
    raise exception 'day_over: guests can play today''s challenge only';
  end if;
  if not exists (select 1 from public.solo_days where play_date = p_date) then
    raise exception 'no_challenge: today''s challenge isn''t ready yet';
  end if;
end;
$$;

create or replace function public.guest_round(p_idx int, p_date date)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  perform private.guest_day_check(p_date);
  if p_idx is null or p_idx not between 1 and 10 then raise exception 'round_not_found: rounds are 1-10'; end if;
  return private.solo_question(p_date, p_idx) || jsonb_build_object('date', p_date);
end;
$$;

create or replace function public.guest_answer(p_idx int, p_choice int, p_date date)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare sd public.solo_days; q public.questions; v_pos int;
begin
  perform private.guest_day_check(p_date);
  select * into sd from public.solo_days where play_date = p_date and idx = p_idx;
  if not found then raise exception 'round_not_found: rounds are 1-10'; end if;
  select * into q from public.questions where id = sd.question_id;
  v_pos := private.correct_position(q.mode, q.answer, sd.option_order);
  return jsonb_build_object('idx', p_idx, 'correct_position', v_pos, 'explanation', q.explanation,
                            'correct', p_choice is not null and p_choice = v_pos, 'is_last', p_idx = 10);
end;
$$;

create or replace function public.solo_info()
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'closed_test', (select invite_only from private.app_flags),
    'today', private.today_utc(),
    'next_reset_at', (private.today_utc() + 1)::timestamp at time zone 'America/New_York',
    'guest_ready', exists (select 1 from public.solo_days where play_date = private.today_utc() - 1),
    'guest_today', exists (select 1 from public.solo_days where play_date = private.today_utc()));
$$;

revoke all on function private.guest_day_check(date) from public, anon, authenticated;
revoke all on function public.guest_round(int, date), public.guest_answer(int, int, date) from public;
grant execute on function public.guest_round(int, date), public.guest_answer(int, int, date) to anon, authenticated;
