/* Mizavo — New Year's fireworks made of the game's balls (build 114).
   On Dec 31 and Jan 1 (the visitor's own date, so it's right in every country, every year) the first page someone
   opens gets about 8 seconds of fireworks: a ball shoots up, then bursts into rings of balls that fall and shrink away.
   They fly over the page without blocking it. Pressing a button or link, or any key, clears them at once, so they
   never cover a game. Once per visit (browser tab), and never with reduce-motion on.
   Sound (build 115): each burst pops softly, at the site's own volume and mute. Browsers keep a page silent until the
   visitor clicks or taps, so a tap on an empty spot turns the pops on and lets the fireworks carry on. nav.ts downloads this file only on those two
   days. To see it on any day, add ?fireworks to the address. */
import { canvasDpr, ui } from './scale';
import { rnd, shuffle } from './dom';
import { sfx, wakeSound } from './sound';
import { isLight, onLight } from './light';
import { MAX_GAP } from './steps';
import { SHADES, WHITE, shade } from '../game/state';

interface Rocket { x: number; y: number; vx: number; vy: number; colors: string[]; size: number; n: number }
interface Spark { x: number; y: number; vx: number; vy: number; r: number; color: string; age: number; life: number; drag: number; fall: number }

const KEY = 'mz_fireworks', STEP = 1000 / 60, RISE = 0.16, MAX_PIXELS = 5e6, LIGHT_PIXELS = 1.5e6;   // the most pixels to draw (fewer in light mode)
/** When each ball goes up (ms) and where (0 left, 1 right). The last ones go together. */
const SHOW: [number, number][] = [[0, 0.5], [650, 0.24], [1200, 0.76], [2000, 0.4], [2500, 0.88], [2900, 0.12], [3900, 0.28], [4050, 0.72], [4300, 0.5]];

/** Did they press something (or a key)? Then they're busy and the fireworks go. The sound button is the exception. */
function pressedSomething(e: Event): boolean {
  const t = e.target;
  if (e.type !== 'click' || !(t instanceof Element)) return true;
  return !t.closest('.sfx') && !!t.closest('a,button,input,select,textarea,label,summary');
}

/** One ball drawn once per color, then stamped: hundreds of balls a frame stay smooth on phones. */
function stamp(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas'), R = 48, g = c.getContext('2d')!, s = shade(color);
  c.width = c.height = R * 2;
  const k = g.createRadialGradient(R * 0.65, R * 0.6, R * 0.08, R, R, R);
  k.addColorStop(0, s.hi); k.addColorStop(0.45, s.base); k.addColorStop(1, s.lo);
  g.fillStyle = k; g.beginPath(); g.arc(R, R, R - 1, 0, Math.PI * 2); g.fill();
  return c;
}

function play(): void {
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  if (!g) return;
  cv.setAttribute('aria-hidden', 'true');
  // above the page, below the page transition's cover
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;pointer-events:none;transition:opacity .25s';
  document.body.append(cv);

  let W = 0, H = 0, over = false;
  const measure = () => {
    W = innerWidth / ui(); H = innerHeight / ui();
    const d = Math.min(canvasDpr(), Math.sqrt((isLight() ? LIGHT_PIXELS : MAX_PIXELS) / (W * H)));
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
  };
  measure(); addEventListener('resize', measure); onLight(() => { if (!over) measure(); });

  const names = Object.keys(SHADES), art = Object.fromEntries(names.map((c) => [c, stamp(c)]));
  const main = shuffle(names.filter((c) => c !== WHITE));   // each burst leads with a different color, white in the middle
  let rockets: Rocket[] = [], sparks: Spark[] = [], next = 0, clock = 0, last = 0, left = 0, raf = 0;

  const launch = (at: number) => {
    const y = H + 14, rise = y - H * rnd(0.2, 0.42);
    const lead = main[next % main.length], second = main[(next + 1) % main.length];
    rockets.push({ x: W * at, y, vx: rnd(-0.5, 0.5), vy: -Math.sqrt(2 * RISE * rise), colors: [lead, second, WHITE], size: rnd(0.85, 1.15), n: 0 });
  };
  const burst = (r: Rocket) => {
    sfx.firework();
    const reach = Math.max(120, Math.min(W * 0.42, H * 0.32, 300)) * r.size, ball = Math.max(6.5, Math.min(12, reach / 21));
    const turn = rnd(0, Math.PI);
    [[20, 1, 1], [13, 0.64, 0.9], [7, 0.3, 0.8]].forEach(([n, far, big], ring) => {
      for (let i = 0; i < n; i++) {
        const a = turn * (ring + 1) + (i / n) * Math.PI * 2, v = reach * far * 0.045 * rnd(0.94, 1.06);
        sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: ball * big * rnd(0.85, 1.1), color: r.colors[ring], age: 0, life: rnd(95, 130), drag: 0.955, fall: 0.045 });
      }
    });
  };
  const step = () => {
    clock += STEP;
    while (next < SHOW.length && clock >= SHOW[next][0]) { launch(SHOW[next][1]); next++; }
    for (const r of rockets) {
      r.x += r.vx; r.y += r.vy; r.vy += RISE;
      if (r.n++ % 3 === 0) sparks.push({ x: r.x, y: r.y + 8, vx: rnd(-0.3, 0.3), vy: 0.6, r: rnd(2.5, 4.5), color: r.colors[0], age: 8, life: 38, drag: 0.98, fall: 0.02 });
      if (r.vy > -1) burst(r);
    }
    rockets = rockets.filter((r) => r.vy <= -1);
    for (const s of sparks) { s.vx *= s.drag; s.vy = s.vy * s.drag + s.fall; s.x += s.vx; s.y += s.vy; s.age++; }
    sparks = sparks.filter((s) => s.age < s.life);
  };
  const ball = (x: number, y: number, r: number, color: string) => g.drawImage(art[color], x - r, y - r, r * 2, r * 2);
  const draw = () => {
    g.clearRect(0, 0, W, H);
    for (const s of sparks) {   // grow out of the burst, then shrink away over the last 40%
      const t = s.age / s.life, k = Math.min(1, 0.45 + s.age / 14) * (t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4);
      ball(s.x, s.y, s.r * k, s.color);
    }
    for (const r of rockets) ball(r.x, r.y, 9, r.colors[0]);
  };
  const end = () => {
    if (over) return; over = true;
    removeEventListener('resize', measure); removeEventListener('click', press, true); removeEventListener('keydown', press, true);
    cv.style.opacity = '0';
    setTimeout(() => { cancelAnimationFrame(raf); cv.remove(); }, 260);
  };
  const press = (e: Event) => { if (pressedSomething(e)) end(); else wakeSound(); };   // scrolling on a phone isn't a click
  addEventListener('click', press, true); addEventListener('keydown', press, true);
  wakeSound();   // plays straight away where the browser already allows sound here
  const frame = (t: number) => {
    left += last ? Math.min(MAX_GAP, t - last) : 0; last = t;
    while (left >= STEP) { step(); left -= STEP; }   // same speed on 60 and 120 Hz screens
    draw();
    if (next >= SHOW.length && !rockets.length && !sparks.length) end();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

/** Start once the opening cover (logo and ring of balls) has cleared, so the two never overlap. */
export function startFireworks(asked: boolean): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (!asked && sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, '1');
  } catch { if (!asked) return; }   // storage blocked: it would replay on every page, so skip it
  let early = false;   // someone already clicked or typed: they're busy, leave them alone
  const busy = (e: Event) => { if (pressedSomething(e)) early = true; else wakeSound(); };
  addEventListener('click', busy, true); addEventListener('keydown', busy, true);
  const go = () => {
    if (document.querySelector('.fxLayer')) { setTimeout(go, 60); return; }
    removeEventListener('click', busy, true); removeEventListener('keydown', busy, true);
    if (!early) play();
  };
  go();
}
