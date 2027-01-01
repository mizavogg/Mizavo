/* Mizavo — light mode (build 116): a plainer, faster look for computers that can't keep up.
   Streaming uses most of a graphics card, and some browsers have graphics acceleration turned off. There the frosted
   blur, the film grain and the drifting light can drop the game to a few frames a second.
   This measures how often the screen really updates. When it stays under about 24 times a second, <html> gets the class
   "light": the glass holds still, frosted panels become plain dark ones and the grain goes (theme.css, game.css).
   One bad moment doesn't stick (Aiden, Jan 1): the full look comes back after 10 minutes, between games or on the next
   page, never in the middle of a round. Only a computer that struggles again before it ever runs smoothly waits longer:
   a day, then a week. One smooth check wipes the slate clean. Remembered in this browser as "until|how many times", so a
   slow computer's next visit starts light (scale-head.js sets it before anything draws).
   To test: add ?light or ?light=off to the address (kept for that tab). */
const SLOW_GAP = 42;      // ms between frames: slower than this counts as struggling. 30 fps battery savers are 33 ms
const WINDOW = 1500;      // measure this long; two slow windows in a row switch light mode on
const AGAIN = 10_000;     // then look again this often: a game or OBS can get heavy later

const WAITS = [10 * 60_000, 24 * 3600_000, 7 * 24 * 3600_000];   // how long light mode lasts: 1st, 2nd, 3rd time in a row
const KEY = 'mz_light', ROUND = new Set(['loading', 'vote', 'reveal']);

const listeners: (() => void)[] = [];
export const isLight = (): boolean => document.documentElement.classList.contains('light');
/** Run this when light mode switches on or off while the page is open. */
export function onLight(fn: () => void): void { listeners.push(fn); }
const inRound = (): boolean => ROUND.has(document.body.dataset.phase || '');

let until = 0, times = 0;
function load(): void { try { const [u, n] = (localStorage.getItem(KEY) || '').split('|'); until = +u || 0; times = +n || 0; } catch { /* storage blocked: this page only */ } }
function save(): void { try { if (times) localStorage.setItem(KEY, until + '|' + times); else localStorage.removeItem(KEY); } catch { /* same */ } }

function set(on: boolean): void {
  document.documentElement.classList.toggle('light', on);
  listeners.forEach((fn) => fn());
}
function turnOn(): void {
  load(); until = Date.now() + WAITS[Math.min(times, WAITS.length - 1)]; times++; save();
  set(true); comeBack();
}
/** Give the full look another try once the wait is over, but not during a round. */
function comeBack(): void {
  setTimeout(() => {
    const go = () => { if (inRound()) return false; set(false); watchSpeed(); return true; };
    if (go()) return;
    const seen = new MutationObserver(() => { if (go()) seen.disconnect(); });
    seen.observe(document.body, { attributes: true, attributeFilter: ['data-phase'] });
  }, Math.max(0, until - Date.now()));
}

export function watchSpeed(): void {
  try { if (sessionStorage.getItem('mz_light_test')) return; } catch { /* storage blocked */ }   // forced on or off for a test
  load();
  if (isLight()) { comeBack(); return; }
  let gaps: number[] = [], start = 0, last = 0, slow = 0, timer = 0, raf = 0;
  const begin = () => { cancelAnimationFrame(raf); clearTimeout(timer); gaps = []; start = last = slow = 0; raf = requestAnimationFrame(frame); };
  const frame = (t: number) => {
    if (document.hidden) return;                                     // started again when the tab is back
    raf = requestAnimationFrame(frame);
    if (!start) { if (!document.querySelector('.fxLayer')) start = last = t; return; }   // page loading is always a bit busy
    gaps.push(t - last); last = t;
    if (t - start < WINDOW) return;
    const middle = gaps.sort((a, b) => a - b)[gaps.length >> 1];     // the middle one, so a single hiccup doesn't count
    gaps = []; start = t;
    if (middle <= SLOW_GAP) {
      if (times && !inRound()) { times = until = 0; save(); }   // smooth with everything moving: forget the bad moment
      cancelAnimationFrame(raf); timer = window.setTimeout(begin, AGAIN); return;
    }
    if (++slow >= 2) { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', back); turnOn(); }
  };
  const back = () => { if (document.hidden) { cancelAnimationFrame(raf); clearTimeout(timer); } else begin(); };
  document.addEventListener('visibilitychange', back);
  begin();
}
