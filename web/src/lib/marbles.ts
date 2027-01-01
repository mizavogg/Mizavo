/* Mizavo — a glass of marbles: balls that fall, roll, bump and pop on one small canvas, drawn like the game's balls.
   Used by the daily challenge (pages/solo-glass.ts). It stops drawing once everything has come to rest. */
import { canvasDpr, ui } from './scale';
import { rnd } from './dom';
import { MAX_GAP } from './steps';
import { shade } from '../game/state';

export interface Marble { x: number; y: number; px: number; py: number; r: number; color: string; popAt?: number; popped?: boolean; age: number }
interface Bit { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number }

const STEP = 1000 / 60, PAD = 5;

export class Marbles {
  balls: Marble[] = [];
  /** the floor is open: everything falls out of the bottom */
  open = false;
  onHit: (speed: number) => void = () => {};
  onPop: () => void = () => {};
  W = 0; H = 0;
  private bits: Bit[] = [];
  private g: CanvasRenderingContext2D;
  private raf = 0; private last = 0; private left = 0; private calm = 0;

  constructor(private cv: HTMLCanvasElement) {
    this.g = cv.getContext('2d')!;
    new ResizeObserver(() => this.measure()).observe(cv);
  }
  /** Fit the canvas to its box (design pixels, see lib/scale.ts); balls already inside keep their places. */
  measure(): void {
    const w = this.cv.clientWidth / ui(), h = this.cv.clientHeight / ui(), d = canvasDpr(); if (!w || !h) return;
    const ow = this.W, oh = this.H; this.W = w; this.H = h;
    this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.g.setTransform(d, 0, 0, d, 0, 0);
    if (ow && (ow !== w || oh !== h)) for (const b of this.balls) { b.x *= w / ow; b.y *= h / oh; b.px = b.x; b.py = b.y; b.r = this.radius(); }
    this.wake();
  }
  /** Sized so that ten balls nearly fill the glass. */
  radius(): number { return Math.max(9, Math.min(36, Math.sqrt(this.W * this.H * 0.5 / (10 * Math.PI)))); }
  add(x: number, y: number, color: string, vx = 0, vy = 0): Marble {
    const b: Marble = { x, y, px: x - vx, py: y - vy, r: this.radius(), color, age: 0 };
    this.balls.push(b); this.wake(); return b;
  }
  /** Give a ball a speed (pixels per step). */
  kick(b: Marble, vx: number, vy: number): void { b.px = b.x - vx; b.py = b.y - vy; this.wake(); }
  /** Push the balls near a point away from it. */
  nudge(x: number, y: number, force: number): void {
    let any = false;
    for (const b of this.balls) {
      const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, reach = b.r + 46;
      if (d < reach) { const k = (1 - d / reach) * force; b.px -= dx / d * k; b.py -= dy / d * k; any = true; }
    }
    if (any) this.wake();
  }
  clear(): void { this.balls = []; this.bits = []; this.open = false; this.g.clearRect(0, 0, this.W, this.H); }
  /** Jump straight to where everything ends up (reduced motion). */
  settle(): void { for (let i = 0; i < 400; i++) this.step(0); this.wake(); }
  /** Where the balls end up in a w × h box, without showing anything (the share picture). Radius r. */
  static pile(colors: string[], w: number, h: number, r: number): Marble[] {
    const m = new Marbles(document.createElement('canvas')); m.W = w; m.H = h;
    m.balls = colors.map((color, i) => { const x = w * rnd(0.15, 0.85), y = h * 0.55 - i * r * 1.5; return { x, y, px: x, py: y, r, color, age: 0 }; });
    for (let i = 0; i < 1000; i++) m.step(0);
    return m.balls;
  }
  wake(): void { this.calm = 0; if (!this.raf) { this.last = performance.now(); this.left = 0; this.raf = requestAnimationFrame(this.frame); } }

  private step(now: number): number {
    const { W, H, balls } = this;
    for (const b of balls) { const vx = (b.x - b.px) * 0.992, vy = (b.y - b.py) * 0.996 + 0.32; b.px = b.x; b.py = b.y; b.x += vx; b.y += vy; }
    const before = balls.map((b) => [b.x - b.px, b.y - b.py]);
    for (let it = 0; it < 8; it++) {
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= m * m || !d2) continue;
        const d = Math.sqrt(d2), o = (m - d) / 2 / d; a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o;
      }
      for (const b of balls) {
        b.x = Math.max(PAD + b.r, Math.min(W - PAD - b.r, b.x));
        if (!this.open && b.y > H - PAD - b.r) b.y = H - PAD - b.r;
      }
    }
    // a new ball that lands exactly on top of another tips over instead of balancing there like a tower
    for (const b of balls) if (b.age++ < 240) for (const a of balls) {
      const dx = b.x - a.x, dy = a.y - b.y;
      if (a !== b && dy > 0 && Math.abs(dx) < b.r * 0.6 && Math.hypot(dx, dy) < a.r + b.r + 1) b.x += (b.x > W / 2 ? -1 : 1) * (Math.abs(dx) < 1 || (dx > 0) === (b.x < W / 2) ? 0.25 : -0.25);
    }
    let fastest = 0;
    balls.forEach((b, i) => {
      const vx = b.x - b.px, vy = b.y - b.py, hit = before[i][1] - vy, side = before[i][0] - vx;
      if (hit > 1.6) { b.py = b.y - (vy - hit * 0.32); this.onHit(hit); }        // a small bounce
      if (Math.abs(side) > 1.2) b.px = b.x - (vx - side * 0.3);
      if (hit > 0.1) {                                                           // rolling slows down, then rests
        b.px += (b.x - b.px) * 0.06;
        if (Math.hypot(b.x - b.px, b.y - b.py) < 0.05) { b.px = b.x; b.py = b.y; }
      }
      fastest = Math.max(fastest, Math.hypot(b.x - b.px, b.y - b.py));
    });
    if (now) for (const b of balls) if (b.popAt && now >= b.popAt) {
      b.popped = true; this.onPop();
      for (let k = 0; k < 16; k++) { const a = rnd(0, Math.PI * 2), s = rnd(1.5, 6); this.bits.push({ x: b.x, y: b.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, color: shade(b.color).base, r: rnd(1.5, 4.5) }); }
    }
    this.balls = balls.filter((b) => !b.popped && b.y < H + 80);
    for (const p of this.bits) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.025; }
    this.bits = this.bits.filter((p) => p.life > 0);
    return fastest;
  }
  private draw(): void {
    const g = this.g; g.clearRect(0, 0, this.W, this.H);
    for (const { x, y, r, color } of this.balls) {
      const s = shade(color), k = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x, y + r * 0.4, r * 0.97, r * 0.72, 0, 0, Math.PI * 2); g.fill();
      k.addColorStop(0, s.hi); k.addColorStop(0.45, s.base); k.addColorStop(1, s.lo);
      g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    for (const p of this.bits) { g.globalAlpha = p.life; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }
  private frame = (t: number): void => {
    this.left += Math.min(MAX_GAP, Math.max(0, t - this.last)); this.last = t;
    let fastest = 0, n = 0;
    while (this.left >= STEP) { fastest = Math.max(fastest, this.step(t)); this.left -= STEP; n++; }   // same speed on 60 and 120 Hz screens
    this.draw();
    if (n) { if (fastest > 0.08 || this.bits.length || this.balls.some((b) => b.popAt)) this.calm = 0; else this.calm += n; }
    this.raf = this.calm > 30 ? 0 : requestAnimationFrame(this.frame);
  };
}
