/* Mizavo — topic picker on the setup screen (decided Nov 9: free for every streamer).
   Every topic starts on; a tap turns one off or back on (Dec 23, 2026). The database draws
   picked categories from today's pool first, then the whole bank, and fills from other topics if the
   channel runs out (start_game, migration 32). Here we only show how many new questions are left and
   warn before the game starts if some rounds will come from other topics. */
import { $, el, show } from '../lib/dom';
import { rpc } from '../lib/supabase';
import { S } from './state';

export const CATEGORIES = [
  ['animals', 'Animals'], ['space', 'Space'], ['geography', 'Geography'], ['history', 'History'],
  ['food', 'Food'], ['science', 'Science'], ['human_body', 'Human body'], ['pop_culture', 'Pop culture'],
  ['language', 'Language'], ['music', 'Music'], ['sports', 'Sports'],
] as const;

type Counts = Record<string, { ff: number[]; ooo: number[] }>;   // new questions left: [easy, medium, hard]
let counts: Counts | null = null;
const ALL = CATEGORIES.map(([id]) => id as string);
let picked = new Set<string>(ALL);                                   // the topics that are on

/** The pick to send to start_game: null = all topics. */
export function pickedCategories(): string[] | null {
  return picked.size < ALL.length ? [...picked].sort() : null;
}

/** False if every topic is off: opens the list and says so, instead of starting a game with no questions. */
export function topicsReady(): boolean {
  if (picked.size) return true;
  openPanel(true); note();
  return false;
}

/** New questions left for the current mode, per difficulty, in these categories. */
function left(cats: readonly string[]): number[] {
  const out = [0, 0, 0];
  if (!counts) return out;
  for (const c of cats) {
    const x = counts[c]; if (!x) continue;
    for (let d = 0; d < 3; d++) {
      if (S.mode !== 'ooo') out[d] += x.ff[d] || 0;
      if (S.mode !== 'ff') out[d] += x.ooo[d] || 0;
    }
  }
  return out;
}
const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);

/** Rounds wanted per difficulty: 30/40/30 for Mix, half each for two levels (an extra round goes to the easier one),
    else all on the picked one (same as the database, start_game). */
function need(rounds: number): number[] {
  const d = $<HTMLSelectElement>('#diff').value;
  if (d !== 'mix') {
    const out = [0, 0, 0];
    const levels = d.split('+').map((x) => ['easy', 'medium', 'hard'].indexOf(x));
    if (levels.length === 1) out[levels[0]] = rounds;
    else { out[levels[0]] = Math.ceil(rounds / 2); out[levels[1]] = Math.floor(rounds / 2); }
    return out;
  }
  const easy = Math.round(rounds * 0.3), hard = Math.floor(rounds * 0.3);
  return [easy, rounds - easy - hard, hard];
}

function render(): void {
  const box = $('#topicChips');
  const focused = [...box.children].indexOf(document.activeElement as HTMLElement);   // redrawing must not lose the keyboard's place
  box.replaceChildren(...CATEGORIES.map(([id, label]) => {
    const on = picked.has(id);
    const b = el('button', 'chip2' + (on ? ' on' : ' off'));
    b.type = 'button'; b.setAttribute('aria-pressed', String(on));
    b.append(el('span', null, label));
    if (counts) b.append(el('small', null, String(sum(left([id])))));
    b.onclick = () => { if (on) picked.delete(id); else picked.add(id); render(); };
    return b;
  }));
  if (focused >= 0) (box.children[focused] as HTMLElement).focus();
  $('#topicDots').replaceChildren(...ALL.map((_, i) => el('i', i < picked.size ? null : 'off')));
  const n = picked.size, total = ALL.length;
  $('#topicPick').textContent = n === total ? `All ${total} on` : n === 1 ? `Only ${CATEGORIES.find(([id]) => picked.has(id))![1]}` : n ? `${n} of ${total} on` : 'None on';
  $('#topicAll').textContent = n === total ? 'Turn all off' : 'Turn all on';
  note();
}

function note(): void {
  const rounds = +$<HTMLSelectElement>('#rounds').value || 5;
  const cats = pickedCategories();
  const warn = $('#topicWarn');
  if (!picked.size) {
    $('#topicNote').textContent = '';
    warn.textContent = 'Turn on at least one topic to start.'; show(warn, true);
    return;
  }
  if (!counts || !cats) {
    $('#topicNote').textContent = counts ? `${sum(left(ALL)).toLocaleString('en-US')} new for you` : '';
    // all topics: the only thing that can run short is the picked difficulty (Dec 10, 2026)
    const all = left(ALL), want = need(rounds);
    // two levels fill in for each other first, so only what both can't cover comes from the third
    const pair = $<HTMLSelectElement>('#diff').value.includes('+');
    const short = !counts ? 0
      : pair ? Math.max(0, rounds - all.reduce((s, n, d) => s + (want[d] ? n : 0), 0))
      : want.reduce((s, n, d) => s + Math.max(0, n - all[d]), 0);
    if (short > 0) warn.textContent = `You've played most of the questions at ${pair ? 'these difficulties' : 'this difficulty'}. ${short} of ${rounds} rounds will come from the nearest difficulty.`;
    show(warn, short > 0);
    return;
  }
  const have = left(cats), want = need(rounds);
  const filled = want.reduce((s, n, d) => s + Math.max(0, n - have[d]), 0);
  $('#topicNote').textContent = `${sum(have).toLocaleString('en-US')} new in ${cats.length === 1 ? 'this topic' : 'these topics'}`;
  if (filled > 0) {
    warn.textContent = filled >= rounds
      ? `You've played every question in ${cats.length === 1 ? 'this topic' : 'these topics'}. This game will use other topics.`
      : `Only enough new questions at this difficulty for ${rounds - filled} of ${rounds} rounds. The other ${filled} will come from other topics.`;
  }
  show(warn, filled > 0);
}

/** The channel's last pick (from its saved settings). */
export function setTopicPick(saved: string[] | null | undefined): void {
  const known = (saved || []).filter((c) => ALL.includes(c));
  picked = new Set(known.length ? known : ALL);
  render();
}

/** Load how many new questions are left. Runs whenever the setup screen opens (they go down after each game). */
export async function refreshTopics(): Promise<void> {
  render();
  try { counts = await rpc<Counts>('my_category_counts'); } catch { counts = null; }   // the counts are a bonus
  render();
}

// the warning depends on mode, rounds and difficulty too
document.querySelectorAll<HTMLElement>('.mode').forEach((b) => b.addEventListener('click', () => setTimeout(render, 0)));
$('#rounds').addEventListener('change', note);
$('#diff').addEventListener('change', render);

$('#topicAll').onclick = () => { picked = new Set(picked.size === ALL.length ? [] : ALL); render(); };

// the list stays folded behind the Topics tile until the streamer opens it
function openPanel(open: boolean): void {
  $('#topicToggle').setAttribute('aria-expanded', String(open));
  $('#topicAct').textContent = open ? 'Done' : 'Turn some off';
  show($('#topicPanel'), open);
}
$('#topicToggle').onclick = () => openPanel($('#topicToggle').getAttribute('aria-expanded') !== 'true');
