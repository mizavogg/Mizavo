/* Mizavo — light mode (build 116): a plainer, faster look for computers that can't keep up.
   Streaming uses most of a graphics card, and some browsers have graphics acceleration turned off. There the frosted
   blur, the film grain and the drifting light can drop the game to a few frames a second.
   This measures how often the screen really updates. When it stays under about 24 times a second, <html> gets the class
   "light": the glass holds still, frosted panels become plain dark ones and the grain goes (theme.css, game.css).
   Remembered for a week in this browser, so the next visit starts light (scale-head.js sets it before anything draws);
   then the full look gets another try. To test: add ?light or ?light=off to the address (kept for that tab). */
const SLOW_GAP = 42;      // ms between frames: slower than this counts as struggling. 30 fps battery savers are 33 ms
const WINDOW = 1500;      // measure this long; two slow windows in a row switch light mode on
const AGAIN = 10_000;     // then look again this often: a game or OBS can get heavy later

const listeners: (() => void)[] = [];
export const isLight = (): boolean => document.documentElement.classList.contains('light');
/** Run this if light mode switches on while the page is open. */
export function onLight(fn: () => void): void { listeners.push(fn); }

function turnOn(): void {
  document.documentElement.classList.add('light');
  try { localStorage.setItem('mz_light', String(Date.now())); } catch { /* storage blocked: light for this page only */ }
  listeners.forEach((fn) => fn());
}

export function watchSpeed(): void {
  let off = false;
  try { off = sessionStorage.getItem('mz_light_test') === 'off'; } catch { /* storage blocked */ }
  if (off || isLight()) return;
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
    if (middle <= SLOW_GAP) { cancelAnimationFrame(raf); timer = window.setTimeout(begin, AGAIN); return; }
    if (++slow >= 2) { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', back); turnOn(); }
  };
  const back = () => { if (document.hidden) { cancelAnimationFrame(raf); clearTimeout(timer); } else begin(); };
  document.addEventListener('visibilitychange', back);
  begin();
}
