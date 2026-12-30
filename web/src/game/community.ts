/* Mizavo — "Your community" on the setup and final screens, plus the "show my channel" switch.
   One call (get_my_community) that only ever returns the logged-in streamer's own channel.
   Test games don't count toward any of it. */
import { $, el, show } from '../lib/dom';
import { SHOW_HIDDEN_BOARDS, channelUrl, emptyRow, plural, recordLine, viewerRow, type GameRecord } from '../lib/boards';
import { api, type Community } from './api';

let mine: Community | null = null;

/** "Chat leads 3–2 all-time", between the two final scores. Waits for a second game: one game isn't a series. */
function seriesLine(r: GameRecord): string {
  if (r.games < 2) return '';
  const ties = r.ties ? ` (${plural(r.ties, 'tie')})` : '';
  if (r.wins === r.losses) return `All square at ${r.wins}–${r.losses} all-time${ties}`;
  return `${r.wins > r.losses ? 'You lead' : 'Chat leads'} ${Math.max(r.wins, r.losses)}–${Math.min(r.wins, r.losses)} all-time${ties}`;
}

function fill(c: Community, ids: { box: string; count: string; record?: string; board: string }): void {
  $(ids.count).textContent = plural(c.total_viewers, 'viewer') + ' all-time';
  if (ids.record) $(ids.record).textContent = recordLine(c.record);
  const ol = $(ids.board); ol.replaceChildren();
  if (!c.top.length) ol.append(emptyRow('Nobody on the board yet. Viewers join by answering in chat.'));
  for (const v of c.top) ol.append(viewerRow(v));
  show($(ids.box), true);
}

/** "Hidden", or how this channel stands on today's board (only while that board is showing) */
function todayLine(c: Community): string {
  if (c.hidden) return 'Your channel is hidden from the public pages.';
  if (!SHOW_HIDDEN_BOARDS) return '';
  if (c.today_rank) return `Your chat is #${c.today_rank} on today's board.`;
  const left = 10 - c.today_rounds;
  return left > 0 ? `Play ${plural(left, 'more round')} today to get on today's board.` : '';
}

function fillLinks(c: Community, linksId: string): void {
  // the pages themselves are in the top bar; here just today's standing and a quick copy of your page link
  const box = $(linksId); box.replaceChildren();
  const line = todayLine(c);
  if (line) box.append(el('span', 'todayLine', line));
  if (!c.hidden) {
    const copy = el('button', 'btn link', 'Copy your page link');
    copy.onclick = async () => {
      const url = location.origin + channelUrl(c.login);
      try { await navigator.clipboard.writeText(url); copy.textContent = 'Copied'; }
      catch { copy.textContent = url; }
      setTimeout(() => copy.textContent = 'Copy your page link', 1800);
    };
    box.append(copy);
  }
}

function syncSwitch(c: Community): void {
  const sw = $<HTMLInputElement>('#publicSw');
  sw.checked = !c.hidden; sw.disabled = false;
}

let run = 0;
/** Setup screen: record + top 10. Fails quietly (the panel just stays hidden). */
export async function loadSetupCommunity(): Promise<void> {
  const me = ++run;
  try {
    const c = await api.community(10);
    if (me !== run) return;
    mine = c;
    fill(c, { box: '#community', count: '#cmCount', record: '#cmRecord', board: '#cmBoard' });
    fillLinks(c, '#cmLinks');
    syncSwitch(c);
  } catch { show($('#community'), false); }
}

/** Final screen: record + top 5, loaded after the game is saved so it includes this game. */
export async function loadFinalCommunity(): Promise<void> {
  show($('#fCommunity'), false); $('#fSeries').textContent = '';
  try {
    const c = await api.community(5);
    mine = c;
    fill(c, { box: '#fCommunity', count: '#fcCount', board: '#fcBoard' });
    $('#fSeries').textContent = seriesLine(c.record);
    fillLinks(c, '#fcLinks');
  } catch { /* stays hidden */ }
}

/** The "Public channel" switch in game settings. */
export function initPublicSwitch(): void {
  const sw = $<HTMLInputElement>('#publicSw');
  sw.onchange = async () => {
    const hidden = !sw.checked;
    sw.disabled = true;
    try {
      await api.setVisibility(hidden);
      if (mine) { mine.hidden = hidden; fillLinks(mine, '#cmLinks'); }
      loadSetupCommunity();
    } catch {
      sw.checked = !sw.checked;   // put it back: the change didn't save
    } finally { sw.disabled = false; }
  };
}
