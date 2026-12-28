/* Mizavo — setup screen: the streamer's chat warm-up links (Nov 13, 2026; be right back link Dec 28, build 99).
   The links hold a secret code for this channel, so they work in OBS without logging in. There are two:
   one for a "starting soon" scene and one for a "be right back" scene (?s=brb, which only changes the panel's title).
   "New links" replaces the code; the old links stop working straight away (use it if a link leaks). */
import { $ } from '../lib/dom';
import { rpc } from '../lib/supabase';
import { confirmBox } from './flow';

type Kind = 'soon' | 'brb';
const url = (code: string, kind: Kind) => `${location.origin}/warmup?k=${code}${kind === 'brb' ? '&s=brb' : ''}`;
const LABEL: Record<Kind, string> = { soon: 'Copy Starting soon link', brb: 'Copy Be right back link' };

async function copy(text: string, btn: HTMLButtonElement, done: string, label: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); btn.textContent = done; }
  catch { window.prompt('Copy your warm-up link:', text); return; }
  setTimeout(() => (btn.textContent = label), 2200);
}

export function initWarmupLink(): void {
  const n = $<HTMLButtonElement>('#warmNew');
  const buttons: [HTMLButtonElement, Kind][] = [[$<HTMLButtonElement>('#warmCopy'), 'soon'], [$<HTMLButtonElement>('#warmCopyBrb'), 'brb']];
  for (const [c, kind] of buttons) {
    c.onclick = async () => {
      c.disabled = true;
      try { const r = await rpc<{ code: string }>('my_warmup_link'); await copy(url(r.code, kind), c, 'Copied. Paste it in OBS', LABEL[kind]); }
      catch (e) { c.textContent = 'Could not get the link'; console.warn(e); setTimeout(() => (c.textContent = LABEL[kind]), 2500); }
      finally { c.disabled = false; }
    };
  }
  n.onclick = async () => {
    if (!await confirmBox('Make new warm-up links?', 'Both old links stop working right away, so you\'ll need to copy the new ones and paste them into OBS.', 'New links')) return;
    n.disabled = true;
    try { await rpc<{ code: string }>('my_warmup_link', { p_new: true }); n.textContent = 'Done. Copy them again'; setTimeout(() => (n.textContent = 'New links'), 3000); }
    catch (e) { console.warn(e); }
    finally { n.disabled = false; }
  };
}
