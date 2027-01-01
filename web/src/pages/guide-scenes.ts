/* Mizavo — the guide's moving scenes (build 84). Each step has a ribbed-glass window that acts the step out on a loop.
   A scene runs only while it's on screen and the tab is visible. With reduced motion it shows its finished state, still.
   The ball motion in the Play scene is the game's own (same as the homepage round): curved flights, gravity,
   collisions, balls shrinking as a bin fills, and the wrong pile popping into fragments. */
import { canvasDpr, ui } from '../lib/scale';
import { stepCounter } from '../lib/steps';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Scene = { play: (at: (ms: number, fn: () => void) => void) => number; still: () => void; stop?: () => void };

/** Runs a scene's timeline on a loop while it's visible. `play` schedules steps with `at` and returns the loop length. */
function mount(box: HTMLElement, scene: Scene): void {
  let timers: number[] = [], on = false;
  const at = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, ms)); };
  const run = () => { timers.forEach(clearTimeout); timers = []; const len = scene.play(at); at(len, run); };
  const start = () => { if (on) return; on = true; if (reduce.matches) scene.still(); else run(); };
  const stop = () => { on = false; timers.forEach(clearTimeout); timers = []; scene.stop?.(); };
  new IntersectionObserver(([en]) => { if (en.isIntersecting && !document.hidden) start(); else stop(); }, { threshold: 0.3 }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}

/** Moves the fake cursor onto an element inside the scene. */
function aim(cur: SVGElement, inner: HTMLElement, target: HTMLElement): void {
  const a = inner.getBoundingClientRect(), b = target.getBoundingClientRect();
  cur.style.transform = `translate(${b.left - a.left + b.width * 0.55}px,${b.top - a.top + b.height * 0.55}px)`;
}
function tap(el: HTMLElement, at: (ms: number, fn: () => void) => void, t: number): void {
  at(t, () => el.classList.add('press')); at(t + 160, () => el.classList.remove('press'));
}

/* ---------- 1. Log in ---------- */
function loginScene(box: HTMLElement): Scene {
  const inner = box.querySelector<HTMLElement>('.sIn')!, cur = box.querySelector<SVGElement>('.cursor')!;
  const btn = box.querySelector<HTMLElement>('.lBtn')!, allow = box.querySelector<HTMLElement>('.lAllow')!;
  const set = (s: string) => { box.dataset.s = s; };
  return {
    play(at) {
      set(''); cur.classList.remove('on'); cur.style.transition = 'none';
      const r = inner.getBoundingClientRect(); cur.style.transform = `translate(${r.width - 40 * ui()}px,${r.height - 30 * ui()}px)`;
      at(300, () => { cur.style.transition = ''; cur.classList.add('on'); aim(cur, inner, btn); });
      tap(btn, at, 1200);
      at(1500, () => set('sheet'));
      at(2300, () => { set('allow'); aim(cur, inner, allow); });
      tap(allow, at, 3300);
      at(3600, () => { set('done'); cur.classList.remove('on'); });
      return 7600;
    },
    still() { set('done'); },
  };
}

/* ---------- 4. Play ---------- */
type Orb = { x: number; y: number; vx: number; vy: number; r: number; bin: number; fly: boolean;
  from: { x: number; y: number }; to: { x: number; y: number }; ctrl: { x: number; y: number }; t0: number; dur: number; popAt?: number; dead?: boolean };
type Part = { x: number; y: number; vx: number; vy: number; life: number; color: string; r: number };
const COLORS = ['#7F95AD', '#B76935'], DARK = ['#3d4a58', '#5b3218'];
const NAMES = ['pixelfox', 'mochi_17', 'kaitoplays', 'lunabean', 'grumpytoast', 'zed_irl', 'novaquinn', 'bricktop', 'sunnyside', 'okapi_ok', 'tealmoth', 'ravi_g'];
const NAME_COLORS = ['#A9BCD0', '#E09A62', '#8FB39A', '#A99BC9', '#E7C39B', '#D9826E'];
const SAYS = [['1', 'fact', '11', '1.', '1!'], ['2', 'fake', '22', '2.']];

function playScene(box: HTMLElement): Scene {
  const inner = box.querySelector<HTMLElement>('.sIn')!, cv = box.querySelector<HTMLCanvasElement>('.balls')!, ctx = cv.getContext('2d')!;
  const feed = box.querySelector<HTMLElement>('.pFeed')!, piles = [...box.querySelectorAll<HTMLElement>('.pPile')];
  const binEls = [...box.querySelectorAll<HTMLElement>('.pBin')], nEls = [...box.querySelectorAll<HTMLElement>('.pN')];
  const timer = box.querySelector<HTMLElement>('.pTimer')!, key = box.querySelector<HTMLElement>('.kcap')!, lock = box.querySelector<HTMLElement>('.pLock')!;
  const you = box.querySelector<HTMLElement>('.pYou')!, chat = box.querySelector<HTMLElement>('.pChatScore')!;
  let W = 0, H = 0, dpr = 1, bins: { x: number; y: number; w: number; h: number }[] = [], orbs: Orb[] = [], parts: Part[] = [], counts = [0, 0], raf = 0;

  function measure(): void {
    const cr = inner.getBoundingClientRect(); const u = ui(); W = cr.width / u; H = cr.height / u; dpr = canvasDpr();
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    bins = piles.map((p) => { const r = p.getBoundingClientRect(); return { x: (r.left - cr.left) / u, y: (r.top - cr.top) / u, w: r.width / u, h: r.height / u }; });
  }
  function say(bin: number, fly: boolean): void {
    const m = document.createElement('p'); m.className = 'pMsg';
    const n = document.createElement('b'); n.textContent = NAMES[(Math.random() * NAMES.length) | 0]; n.style.color = NAME_COLORS[(Math.random() * NAME_COLORS.length) | 0];
    m.append(n, SAYS[bin][(Math.random() * SAYS[bin].length) | 0]); feed.append(m);
    while (feed.children.length > 1 && feed.scrollHeight > feed.clientHeight + 2) feed.firstElementChild!.remove();
    if (!fly) return;
    const ir = inner.getBoundingClientRect(), mr = m.getBoundingClientRect(), b = bins[bin];
    const u = ui(), from = { x: (mr.left - ir.left) / u + Math.min(mr.width / u, 120), y: (mr.top - ir.top + mr.height / 2) / u }, to = { x: rnd(b.x + 12, b.x + b.w - 12), y: b.y + 4 };
    orbs.push({ x: from.x, y: from.y, vx: 0, vy: 0, r: 7, bin, fly: true, from, to,
      ctrl: { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - rnd(50, 110) }, t0: performance.now(), dur: rnd(500, 750) });
  }
  function step(now: number): void {
    for (const o of orbs) {
      if (!o.fly) continue;
      const t = (now - o.t0) / o.dur; if (t < 0) continue;
      if (t >= 1) { o.x = o.to.x; o.y = o.to.y; o.fly = false; o.vx = rnd(-1, 1); o.vy = 2; counts[o.bin]++; nEls[o.bin].textContent = counts[o.bin] + ' votes'; continue; }
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, u = 1 - e;
      o.x = u * u * o.from.x + 2 * u * e * o.ctrl.x + e * e * o.to.x; o.y = u * u * o.from.y + 2 * u * e * o.ctrl.y + e * e * o.to.y;
    }
    for (let c = 0; c < 2; c++) {
      const rect = bins[c], list = orbs.filter((o) => !o.fly && o.bin === c); if (!rect || !list.length) continue;
      const tr = clamp(Math.sqrt(rect.w * rect.h * 0.42 / (Math.PI * Math.max(1, list.length))), 3.5, 16);
      for (const o of list) {
        o.r += (tr - o.r) * 0.08; o.vy += 0.35; o.vx *= 0.99; o.vy *= 0.995; o.x += o.vx; o.y += o.vy;
        if (o.x < rect.x + o.r + 3) { o.x = rect.x + o.r + 3; o.vx = Math.abs(o.vx) * 0.4; }
        if (o.x > rect.x + rect.w - o.r - 3) { o.x = rect.x + rect.w - o.r - 3; o.vx = -Math.abs(o.vx) * 0.4; }
        if (o.y > rect.y + rect.h - o.r - 3) { o.y = rect.y + rect.h - o.r - 3; o.vy = -Math.abs(o.vy) * 0.25; o.vx *= 0.92; }
      }
      for (let it = 0; it < 2; it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, d2 = dx * dx + dy * dy;
        if (d2 >= m * m || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (m - d) / 2;
        a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) { const imp = vn * 0.45; a.vx += nx * imp; a.vy += ny * imp; b.vx -= nx * imp; b.vy -= ny * imp; }
      }
    }
    for (const o of orbs) if (o.popAt && now >= o.popAt && !o.dead) {
      o.dead = true;
      for (let k = 0; k < 7; k++) { const a = rnd(0, Math.PI * 2), s = rnd(1.5, 4.5); parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, color: COLORS[o.bin], r: rnd(1.5, 3) }); }
    }
    orbs = orbs.filter((o) => !o.dead);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.025; }
    parts = parts.filter((p) => p.life > 0);
  }
  function draw(): void {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (const o of orbs) {
      const g = ctx.createRadialGradient(o.x - o.r * 0.32, o.y - o.r * 0.4, o.r * 0.05, o.x, o.y, o.r);
      g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.18, COLORS[o.bin]); g.addColorStop(1, DARK[o.bin]);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.restore();
    }
    for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  new ResizeObserver(() => measure()).observe(inner);
  const steps = stepCounter();
  const loop = (now: number) => { for (let i = steps(now); i > 0; i--) step(now); draw(); raf = requestAnimationFrame(loop); };
  function reset(): void {
    orbs = []; parts = []; counts = [0, 0]; feed.textContent = ''; nEls.forEach((n) => (n.textContent = '0 votes'));
    binEls.forEach((b) => b.classList.remove('right', 'wrong')); timer.textContent = '15'; timer.classList.remove('low');
    key.classList.remove('down'); lock.classList.remove('on'); you.textContent = '2'; chat.textContent = '2'; measure();
  }
  return {
    play(at) {
      reset(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      const order: number[] = []; [26, 14].forEach((v, i) => { for (let k = 0; k < v; k++) order.push(i); }); order.sort(() => Math.random() - 0.5);
      order.forEach((bin, i) => at(200 + Math.pow(i / order.length, 1.4) * 5200, () => say(bin, true)));
      for (let s = 14; s >= 0; s--) at((15 - s) * 400, () => { timer.textContent = String(s); timer.classList.toggle('low', s <= 4); });
      at(2600, () => key.classList.add('down')); at(2780, () => { key.classList.remove('down'); lock.classList.add('on'); });
      at(6400, () => {
        const now = performance.now();
        for (const o of orbs) { if (o.bin !== 0) o.popAt = now + 350 + Math.random() * 900; else { o.vy = -rnd(4, 10); o.vx += rnd(-2, 2); } }
        binEls[0].classList.add('right'); binEls[1].classList.add('wrong');
        lock.textContent = 'You picked Fact. Right, and so did chat.';
      });
      at(7300, () => { you.textContent = '3'; chat.textContent = '3'; for (const o of orbs) if (o.bin === 0) o.vy = -rnd(3, 8); });
      at(200, () => { lock.textContent = 'You locked in. Your pick stays hidden until the reveal.'; });
      return 11000;
    },
    still() {
      reset(); timer.textContent = '6';
      for (let i = 0; i < 9; i++) say(i % 3 ? 0 : 1, false);
      [26, 14].forEach((v, c) => { nEls[c].textContent = v + ' votes'; const b = bins[c];
        for (let k = 0; k < v; k++) orbs.push({ x: rnd(b.x + 12, b.x + b.w - 12), y: rnd(b.y, b.y + b.h), vx: 0, vy: 0, r: 7, bin: c, fly: false, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, ctrl: { x: 0, y: 0 }, t0: 0, dur: 1 }); });
      for (let i = 0; i < 500; i++) step(performance.now());
      lock.classList.add('on'); draw();
    },
    stop() { cancelAnimationFrame(raf); },
  };
}


/* ---------- 2. Settings ---------- */
function settingsScene(box: HTMLElement): Scene {
  const segs = new Map([...box.querySelectorAll<HTMLElement>('.seg')].map((g) => [g.dataset.seg!, g]));
  const min = box.querySelector<HTMLElement>('.sMin')!, tgs = new Map([...box.querySelectorAll<HTMLElement>('.tg')].map((t) => [t.dataset.tg!, t]));
  /** Slides the glass bubble onto option `i` of a picker. */
  const pick = (name: string, i: number) => {
    const g = segs.get(name)!, opts = [...g.querySelectorAll('span')], bub = g.querySelector<HTMLElement>('.bub')!;
    opts.forEach((o, k) => o.classList.toggle('on', k === i));
    bub.style.left = opts[i].offsetLeft + 'px'; bub.style.width = opts[i].offsetWidth + 'px';
  };
  const mins = (s: string) => { if (min.textContent !== s) { min.textContent = s; min.classList.add('bump'); setTimeout(() => min.classList.remove('bump'), 300); } };
  const tog = (n: string, on: boolean) => tgs.get(n)!.classList.toggle('on', on);
  /** The game's real defaults: Mixed, Mix, 5 rounds of 30 seconds. */
  const base = () => { pick('mode', 2); pick('diff', 3); pick('rounds', 0); pick('secs', 3); mins('4'); tog('blind', true); tog('final', true); tog('streamer', false); };
  new ResizeObserver(() => { for (const [n, g] of segs) { const i = [...g.querySelectorAll('span')].findIndex((o) => o.classList.contains('on')); if (i >= 0) pick(n, i); } }).observe(box);
  return {
    play(at) {
      base();
      at(900, () => pick('mode', 0)); at(1700, () => pick('mode', 1)); at(2500, () => pick('mode', 2));
      at(3300, () => pick('diff', 0)); at(4000, () => pick('diff', 2)); at(4700, () => pick('diff', 3));
      at(5500, () => { pick('secs', 2); mins('3'); }); at(6300, () => { pick('secs', 1); });
      at(7100, () => { pick('secs', 3); pick('rounds', 1); mins('8'); }); at(7900, () => { pick('rounds', 0); mins('4'); });
      at(8700, () => tog('streamer', true)); at(9500, () => tog('blind', false)); at(10100, () => tog('blind', true));
      at(11000, () => tog('streamer', false));
      return 12000;
    },
    still: base,
  };
}

/* ---------- 3. OBS ---------- */
function obsScene(box: HTMLElement): Scene {
  const set = (s: string) => { box.dataset.s = s; };
  return {
    play(at) {
      set('');
      at(600, () => set('cap'));
      at(2000, () => set('cap alt'));
      at(2800, () => set('cap alt crop'));
      at(3900, () => set('cap crop'));
      at(4600, () => set('cap crop zone'));
      at(5400, () => set('cap crop zone cam'));
      return 9000;
    },
    still() { set('cap crop zone cam'); },
  };
}

/* ---------- Starting Soon warm-up ---------- */
const WARM_QS: [string, number][] = [['Octopuses have 3 hearts.', 0], ['Bats are blind.', 1], ['Sound travels faster in water.', 0]];
function warmupScene(box: HTMLElement): Scene {
  const piles = [...box.querySelectorAll<HTMLElement>('.wuPile')], bins = [...box.querySelectorAll<HTMLElement>('.wuBin')];
  const q = box.querySelector<HTMLElement>('.wuQ')!, t = box.querySelector<HTMLElement>('.wuT')!;
  let n = 0;
  const clear = () => { piles.forEach((p) => (p.textContent = '')); bins.forEach((b) => b.classList.remove('right', 'wrong')); };
  const ball = (i: number) => piles[i].append(document.createElement('i'));
  return {
    play(at) {
      const [text, ans] = WARM_QS[n++ % WARM_QS.length]; clear(); q.textContent = text; t.textContent = '35';
      const votes = ans === 0 ? [11, 5] : [4, 12], order: number[] = [];
      votes.forEach((v, i) => { for (let k = 0; k < v; k++) order.push(i); }); order.sort(() => Math.random() - 0.5);
      order.forEach((b, i) => at(300 + i * 280 + Math.random() * 120, () => ball(b)));
      for (let s = 34; s >= 0; s -= 1) at((35 - s) * 150, () => (t.textContent = String(s)));
      at(5600, () => { bins[ans].classList.add('right'); bins[1 - ans].classList.add('wrong'); piles[1 - ans].querySelectorAll('i').forEach((b, k) => setTimeout(() => b.classList.add('pop'), k * 60)); });
      return 8200;
    },
    still() { clear(); q.textContent = WARM_QS[0][0]; t.textContent = '12'; for (let k = 0; k < 11; k++) ball(0); for (let k = 0; k < 5; k++) ball(1); },
  };
}

/* ---------- 5. Report ---------- */
function reportScene(box: HTMLElement): Scene {
  const inner = box.querySelector<HTMLElement>('.sIn')!, cur = box.querySelector<SVGElement>('.cursor')!;
  const link = box.querySelector<HTMLElement>('[data-t="report"]')!, opt = box.querySelector<HTMLElement>('[data-t="pick"]')!, send = box.querySelector<HTMLElement>('[data-t="send"]')!;
  const set = (s: string) => { box.dataset.s = s; };
  return {
    play(at) {
      set(''); opt.classList.remove('sel'); cur.classList.remove('on'); cur.style.transition = 'none';
      const r = inner.getBoundingClientRect(); cur.style.transform = `translate(${r.width - 40 * ui()}px,${r.height - 30 * ui()}px)`;
      at(300, () => { cur.style.transition = ''; cur.classList.add('on'); aim(cur, inner, link); });
      tap(link, at, 1200);
      at(1450, () => set('dlg'));
      at(2100, () => aim(cur, inner, opt));
      at(2900, () => opt.classList.add('sel'));
      at(3300, () => aim(cur, inner, send));
      tap(send, at, 4200);
      at(4500, () => { set('done'); cur.classList.remove('on'); });
      return 7800;
    },
    still() { set('done'); },
  };
}

const SCENES: Record<string, (box: HTMLElement) => Scene> = { login: loginScene, settings: settingsScene, obs: obsScene, warmup: warmupScene, play: playScene, report: reportScene };

export function initScenes(): void {
  document.querySelectorAll<HTMLElement>('.scene').forEach((box) => {
    const make = SCENES[box.dataset.scene || '']; if (make) mount(box, make(box));
  });
}
