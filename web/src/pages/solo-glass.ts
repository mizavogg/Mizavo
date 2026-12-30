/* Mizavo — the glass on the daily challenge (build 109).
   The start screen shows ten balls in ribbed glass. Play lets them drop out; each right answer sends its ball back in,
   a wrong one pops. The glass warms up with a streak, the balls rattle in the last 5 seconds, and at the end the
   score is counted as the balls land. Purely decoration: screen readers skip it, and with reduced motion
   the balls are simply there or not. */
import { $, el, rnd } from '../lib/dom';
import { ui } from '../lib/scale';
import { sfx } from '../lib/sound';
import { Marbles, type Marble } from '../lib/marbles';
import { ribbedGlass, warmLight } from '../lib/ribbed';
import { OPT_COLORS, SPHERE } from '../game/state';

const FLIGHT = 560;             // ms from the answer to the glass
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const MIX = [0, 1, 0, 2, 1, 3, 0, 1, 2, 3].map((i) => OPT_COLORS.ooo[i]);
/** n balls in Mizavo's colors, for when we don't know which answers were picked (a reloaded page). */
export const mixed = (n: number): string[] => MIX.slice(0, n);

const stage = $('#glass'), box = new Marbles(stage.querySelector<HTMLCanvasElement>('.balls')!);
let heat = 0, heatTo = 0, run = 0, playing = false, lastHit = 0;
/** Later, unless the glass has moved on to another screen by then. */
const later = (fn: () => void, ms: number) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };

box.onHit = (speed) => { const now = performance.now(); if (playing && speed > 2.5 && now - lastHit > 70) { lastHit = now; sfx.land(); } };
box.onPop = () => sfx.pop();
const at = (e: PointerEvent) => { const r = stage.getBoundingClientRect(), u = ui(); return [(e.clientX - r.left) / u, (e.clientY - r.top) / u] as const; };
stage.addEventListener('pointermove', (e) => { if (!reduced()) box.nudge(...at(e), 1.6); });
stage.addEventListener('pointerdown', (e) => { if (reduced()) return; const [x, y] = at(e); box.nudge(x, y + 30, 11); if (box.balls.length) sfx.land(); });

ribbedGlass(stage, stage.querySelector<HTMLCanvasElement>('.rGlow')!, stage.querySelector<HTMLCanvasElement>('.rEdges')!, 5, (blob, w, h, s, c) => {
  warmLight(blob, w, h, s, c);
  heat += (heatTo - heat) * (heatTo > heat ? 0.05 : 0.14);   // warms up slowly, cools quickly after a miss
  if (heat > 0.01) blob(0.5 + 0.06 * s(0.0006), 1.05, 0.95, 0.35 + 0.75 * heat, [[0, `rgba(240,160,95,${0.95 * heat})`], [0.4, `rgba(183,105,53,${0.75 * heat})`], [1, 'rgba(183,105,53,0)']]);
  stage.style.setProperty('--heat', heat.toFixed(3));
});
function warm(v: number): void {
  heatTo = Math.max(0, Math.min(1, v));
  if (reduced()) { heat = heatTo; stage.style.setProperty('--heat', String(heat)); }
}
const dropIn = (color: string, vy = 1) => box.add(box.W * rnd(0.3, 0.7), -40, color, rnd(-1, 1), vy);
function settled(colors: string[]): void { colors.forEach((c, i) => box.add(box.W * rnd(0.2, 0.8), box.H * 0.5 - i * 20, c)); box.settle(); }

export const glass = {
  /** Put the empty glass on the start/results card or beside the question; null hides it (error screens). */
  place(where: 'intro' | 'round' | null, done = false): void {
    run++; playing = where === 'round'; warm(0); box.clear();
    const card = $('#intro'); card.classList.toggle('hasGlass', where === 'intro'); card.classList.toggle('done', done);
    if (where) { $(where === 'intro' ? '#introGlass' : '#roundGlass').append(stage); box.measure(); }
  },
  /** Balls that are already there (coming back to a game or to finished results), or that pour in one by one. */
  fill(colors: string[], pour = true): void {
    if (reduced() || !pour) { settled(colors); return; }
    colors.forEach((c, i) => later(() => dropIn(c), 250 + i * 170));
  },
  /** Play was pressed: the balls drop out of the bottom. */
  async drain(): Promise<void> {
    if (reduced() || !box.balls.length) return;
    run++; box.open = true; box.wake();
    await new Promise((r) => setTimeout(r, FLIGHT));
  },
  /** The ball on the picked answer arcs into the glass. Resolves with it once it's in (null if the screen changed). */
  fly(answer: HTMLElement, color: string): Promise<Marble | null> {
    if (reduced()) return Promise.resolve(null);
    const mine = run, u = ui(), key = answer.querySelector<HTMLElement>('.key')!, from = key.getBoundingClientRect(), to = stage.getBoundingClientRect();
    const r = box.radius(), R = r * u, f = el('div', 'flyer'); f.setAttribute('aria-hidden', 'true');
    f.style.width = f.style.height = R * 2 + 'px'; f.style.background = SPHERE[color]; document.body.append(f); key.style.visibility = 'hidden';
    const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, lx = box.W * rnd(0.35, 0.65), x1 = to.left + lx * u, y1 = to.top + R * 0.4;
    const top = 2 * (Math.min(y0, y1) - 44 * u) - (y0 + y1) / 2, t0 = performance.now(), small = from.width / 2 / R;
    return new Promise((done) => {
      const go = (t: number) => {
        const p = Math.min(1, Math.max(0, (t - t0) / FLIGHT)), q = 1 - p, size = small + (1 - small) * Math.min(1, p * 1.6);
        if (mine !== run) { f.remove(); done(null); return; }
        f.style.transform = `translate(${x0 + (x1 - x0) * p - R}px,${q * q * y0 + 2 * q * p * top + p * p * y1 - R}px) scale(${size})`;
        if (p < 1) { requestAnimationFrame(go); return; }
        f.remove(); done(box.add(lx, r * 0.4, color, Math.max(-3, Math.min(3, (x1 - x0) / u / FLIGHT * 8)), 5));
      };
      requestAnimationFrame(go);
    });
  },
  /** The answer is in: a right ball stays, a wrong one pops shortly after it lands. The glow follows the streak. */
  result(ball: Promise<Marble | null>, right: boolean, streak: number, color: string): void {
    warm(streak / 5);
    if (reduced()) { if (right) { box.add(box.W / 2, 20, color); box.settle(); } return; }
    if (!right) ball.then((b) => { if (b) { b.popAt = performance.now() + 500; box.wake(); } });
  },
  /** No answer in time: the glow goes out. */
  miss(): void { warm(0); },
  /** Last 5 seconds: the balls shake with each tick, a little harder every time. */
  rattle(secLeft: number): void {
    if (reduced()) return;
    for (const b of box.balls) box.kick(b, b.x - b.px + rnd(-0.4, 0.4), -(1.1 + (5 - secLeft) * 0.45) * rnd(0.6, 1.4));
  },
  /** End of a game: one ball drops for each right answer and `each` gets the running count; then they all hop. */
  countIn(colors: string[], each: (n: number) => void, end: () => void): void {
    if (reduced()) { settled(colors); warm(colors.length / 10); each(colors.length); end(); return; }
    each(0);
    colors.forEach((c, i) => {
      later(() => dropIn(c, 4), 350 + i * 260);
      later(() => { each(i + 1); sfx.count(i + 1); warm((i + 1) / 10); }, 720 + i * 260);
    });
    later(() => { end(); for (const b of box.balls) box.kick(b, rnd(-1, 1), -rnd(5, 9)); }, 950 + colors.length * 260);
  },
};
