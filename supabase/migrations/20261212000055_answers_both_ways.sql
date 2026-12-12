-- Mizavo migration 55 (Dec 12, 2026): one answer scheme everywhere, the other still counts.
-- The site now shows the same kind of answer key in every mode. So nobody's answer is lost, numbers and
-- letters both count in both modes: Fact or Fake now also takes A (= Fact) and B (= Fake).
-- Odd One Out already took both A–D and 1–4 (migration 48). Same rules as parseVote (game/chat.ts).
-- Only the two Fact or Fake lines change from migration 50.

create or replace function private.parse_vote(p_text text, p_mode text)
returns smallint language plpgsql immutable set search_path to '' as $$
declare t text := regexp_replace(lower(trim(coalesce(p_text, ''))), '^!(vote|v)\s*', ''); w text;
begin
  if length(t) > 12 then return null; end if;
  w := substring(t from '^([a-z]+|[0-9]+)(?:[^a-z0-9].*)?$');
  if w is null then return null; end if;
  if w ~ '^(.)\1+$' then w := left(w, 1); end if;
  if p_mode = 'ff' then
    if w ~ '^(1|a|fact|true|real|yes|t)$' then return 0; end if;
    if w ~ '^(2|b|fake|false|cap|no)$' then return 1; end if;
    return null;
  end if;
  if w ~ '^[a-d]$' then return ascii(w) - 97; end if;
  if w ~ '^[1-4]$' then return w::int - 1; end if;
  return null;
end $$;
