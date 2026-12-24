/* Mizavo café homepage mockup. Three parts: materials (tile, wood, floor and ribbed glass, WebGL),
   the counter scale in the hero, and the sample round with glass jars. */
import { $, still, DPR, rnd, clamp, GLASS, program, materials, ball, PICS, vote, slots, drawScale } from './kit.js';
{
/* ---------- hero: ribbed glass and counter scale ---------- */
const hero = document.querySelector('.hero'), win = $('window'), sc = $('scale'), sx = sc.getContext('2d'), glass = program($('glass'), GLASS);
let W = 0, H = 0, base = 0, wTop = 0, wH = 0;
const scaleK = () => clamp(wH / 340, .8, 1.25) * (W < 420 ? .95 : 1);
function fitHero() {
  W = hero.clientWidth; H = hero.clientHeight; wTop = win.offsetTop; wH = win.clientHeight; base = wTop + wH + 5;
  sc.width = W * DPR; sc.height = H * DPR; sc.style.width = W + 'px'; sc.style.height = H + 'px';
  drawName();
}
// each letter as centre lines on a 0-100 tall grid: [advance, ...strokes]; bulbs are spaced along the strokes
const LETTERS = [[92, [[0, 100], [0, 0], [46, 62], [92, 0], [92, 100]]], [0, [[0, 0], [0, 100]]], [70, [[0, 0], [70, 0], [0, 100], [70, 100]]], [88, [[0, 100], [44, 0], [88, 100]], [[17, 66], [71, 66]]], [88, [[0, 0], [44, 100], [88, 0]]],
  [100, Array.from({ length: 49 }, (_, i) => [50 + 50 * Math.sin(i / 48 * 6.2832), 50 - 50 * Math.cos(i / 48 * 6.2832)])]];
function along(pts, gap) { // evenly spaced points, always one on each end
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1], n = Math.max(1, Math.round(tot / gap)), out = []; let j = 1;
  for (let i = 0; i <= n; i++) { const d = tot * i / n; while (j < L.length - 1 && L[j] < d) j++; const t = (d - L[j - 1]) / (L[j] - L[j - 1]); out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]); }
  return out;
}
const ext = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [b[0] + (b[0] - a[0]) / l * 24, b[1] + (b[1] - a[1]) / l * 24]; };
/** One letter on the 0-100 grid, stroked w wide and cut flat at the top, bottom and sides, so points and corners end in clean edges with an even rim. */
function outline(c, n, w) {
  const [adv, ...st] = LETTERS[n], e = w / 2, side = e + (n === 3 || n === 4 ? 9 : 0); c.lineWidth = w; c.miterLimit = 10;
  c.beginPath(); c.rect(-side, -e, adv + side * 2, 100 + w); c.clip(); c.beginPath();
  for (const s of st) { const q = n === 5 ? s.slice(0, -1) : n === 3 && s === st[1] ? s : [ext(s[1], s[0]), ...s, ext(s[s.length - 2], s[s.length - 1])]; q.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0], p[1])); if (n === 5) c.closePath(); }
  c.stroke();
}
/** Optical spacing: every pair of letters gets the same open area between its outlines, measured row by row.
    A row counts for at most DEEP, so the hollow inside a Z or beside an O doesn't pull its neighbour in too far. */
const SPACED = (() => {
  const OPEN = 23, DEEP = 34, LEAST = 7, X = 40, cv = document.createElement('canvas'), c = cv.getContext('2d', { willReadFrequently: true }); cv.width = 200; cv.height = 128;
  const edges = LETTERS.map((_, n) => { c.save(); c.clearRect(0, 0, 200, 128); c.translate(X, 14); c.strokeStyle = '#000'; outline(c, n, 28); c.restore(); const d = c.getImageData(0, 0, 200, 128).data;
    return Array.from({ length: 128 }, (_, y) => { let l = -1, r = -1; for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 127) { if (l < 0) l = x; r = x + 1; } return l < 0 ? null : [l - X, r - X]; }); });
  const at = [0]; for (let n = 1; n < LETTERS.length; n++) { let s = 40; const gaps = () => edges[n].flatMap((e, y) => e && edges[n - 1][y] ? [s + e[0] - edges[n - 1][y][1]] : []);
    for (s = 220; s > 0; s -= .25) { const g = gaps(); if (Math.min(...g) <= LEAST || g.reduce((a, b) => a + Math.min(b, DEEP), 0) / g.length <= OPEN) break; } at.push(at[n - 1] + s); }
  return { at, total: at[at.length - 1] + LETTERS[LETTERS.length - 1][0] };
})();
function drawName() {
  const cv = $('lights'), c = cv.getContext('2d'), { at, total } = SPACED, small = W < 700;
  cv.width = W * DPR; cv.height = wH * DPR; c.scale(DPR, DPR);
  const room = wH - 158 * scaleK(), z = Math.min((W * (small ? .84 : .62)) / (total + 26), room * .5 / 126), x0 = (W - total * z) / 2, y0 = Math.max(small ? 40 : 34, (room - 100 * z) / 2 - 4), rail = y0 + 114 * z;
  const metal = (y, h) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#F0BE8E'); g.addColorStop(.35, '#B76935'); g.addColorStop(1, '#4a2410'); return g; };
  const glow = c.createRadialGradient(W / 2, 0, 0, W / 2, 0, total * z * .62); glow.addColorStop(0, 'rgba(20,10,5,.72)'); glow.addColorStop(1, 'rgba(20,10,5,0)');
  c.save(); c.translate(0, y0 + 50 * z); c.scale(1, .42); c.fillStyle = glow; c.fillRect(0, -W, W, W * 2); c.restore();
  // rods from the canopy, and the rail the letters stand on
  for (const x of [x0 - 20 * z, x0 + total * z + 20 * z]) { c.fillStyle = '#8a4d26'; c.fillRect(x - 1.5, 0, 3, rail); }
  c.shadowColor = '#000a'; c.shadowBlur = 14; c.shadowOffsetY = 7; c.fillStyle = metal(rail, 8); c.beginPath(); c.roundRect(x0 - 26 * z, rail, total * z + 52 * z, small ? 5 : 8, 4); c.fill();
  // each layer is cut flat at the top, bottom and sides, so points and corners end in clean edges with an even rim
  const line = (w, fill) => { c.strokeStyle = fill; LETTERS.forEach((_, n) => { c.save(); c.translate(x0 + at[n] * z, y0); c.scale(z, z); outline(c, n, w); c.restore(); }); };
  c.shadowColor = 'transparent';
  line(28, metal(-14, 128)); line(21, '#3a1b0d'); line(18.5, '#7d3f1c');
  const R = 4.7 * z; c.globalCompositeOperation = 'lighter';
  const bulbs = []; LETTERS.forEach(([, ...st], n) => { const x = at[n]; for (const s of st) for (const q of along(s, 15.5)) if (!bulbs.some(b => Math.hypot(b[0] - x - q[0], b[1] - q[1]) < 9)) bulbs.push([x + q[0], q[1]]); });
  for (const [bx, by] of bulbs) { const x = x0 + bx * z, y = y0 + by * z, g = c.createRadialGradient(x, y, 0, x, y, R * 3.4); g.addColorStop(0, 'rgba(255,190,110,.5)'); g.addColorStop(1, 'rgba(255,150,70,0)'); c.fillStyle = g; c.fillRect(x - R * 4, y - R * 4, R * 8, R * 8); }
  c.globalCompositeOperation = 'source-over';
  for (const [bx, by] of bulbs) { const x = x0 + bx * z, y = y0 + by * z, g = c.createRadialGradient(x - R * .25, y - R * .3, 0, x, y, R); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#FFF0D2'); g.addColorStop(1, '#F3B878'); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }
}
const S = { n: 7, tilt: 0, v: 0, fly: [], wait: 1, mode: 'in' }, KEEP = 4;
function tickScale(dt) {
  S.wait -= dt;
  if (S.wait < 0) {
    if (S.mode === 'in') {
      if (S.n + S.fly.length < slots.length) { S.fly.push({ t: 0, i: S.n + S.fly.length }); S.wait = rnd(.4, .9); }
      else if (!S.fly.length) { S.mode = 'out'; S.wait = 3; }
    } else if (S.n > KEEP) { S.n--; S.fly.push({ t: 0, i: S.n, back: true }); S.wait = .13; }
    else if (!S.fly.length) { S.mode = 'in'; S.wait = 1.8; }
  }
  for (const f of S.fly) f.t += dt / (f.back ? .7 : .95);
  while (S.fly[0] && S.fly[0].t >= 1) { if (!S.fly.shift().back) { S.n++; S.v += .9; } }
  const target = clamp((S.n - 11) / 7, -1, 1);
  S.v += (target - S.tilt) * 26 * dt; S.v *= Math.exp(-3.4 * dt); S.tilt += S.v * dt;
}
/* ---------- sample round ---------- */
const QS = [['Octopuses have three hearts.', 0, 'Two hearts pump blood to the gills and one pumps it to the rest of the body.', .62],
  ['The Great Wall of China is visible from the Moon with the naked eye.', 1, 'From the Moon it is far too narrow to make out.', .66],
  ['Sound travels faster in water than in air.', 0, 'It moves a little over four times faster in water.', .4]];
const jc = $('jars'), jx = jc.getContext('2d'), SECS = 15, COL = ['127,149,173', '183,105,53'];
let JW = 0, JH = 0, jars = [], balls = [], qi = 0, no = 3, score = [2, 1], left = SECS, pick = -1, open = true, drop = 0, cnt = [0, 0], pops = [];
let HEAD = 58, small = false;
function fitJars() { JW = jc.clientWidth; JH = jc.clientHeight; jc.width = JW * DPR; jc.height = JH * DPR; small = JW < 560;
  const g = small ? 10 : 20, w = (JW - g) / 2, top = 40; HEAD = small ? 60 : 40; jars = [0, w + g].map(x => ({ x, w, y: top, h: JH - top - 3 }));
  for (const b of balls) { const j = jars[b.k]; b.x = b.px = clamp(b.x, j.x + b.r, j.x + j.w - b.r); b.y = b.py = Math.min(b.y, j.y + j.h - b.r); } }
function add(k) { const j = jars[k], x = j.x + j.w * rnd(.2, .8); balls.push({ k, x, y: -14, px: x + rnd(-1, 1), py: -17, r: 11, p: Math.random() < .7 ? Math.random() * PICS.length | 0 : -1 }); cnt[k]++; }
// each ball keeps its own space: positions are corrected until nothing overlaps, and the lower ball holds its ground
function phys() {
  for (const k of [0, 1]) { const j = jars[k], L = balls.filter(b => b.k === k); if (!L.length) continue;
    const tr = clamp(Math.sqrt(j.w * (j.h - HEAD) * .52 / (Math.PI * L.length)), 8, 23), lo = j.x + 5, hi = j.x + j.w - 5, fl = j.y + j.h - 5;
    for (const b of L) { b.r += (tr - b.r) * .06; const vx = clamp((b.x - b.px) * .96, -7, 7), vy = clamp((b.y - b.py) * .985 + .3, -9, 9); b.px = b.x; b.py = b.y; b.x += Math.abs(vx) < .02 ? 0 : vx; b.y += vy; }
    L.sort((a, b) => b.y - a.y);
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < L.length; i++) { const a = L[i]; for (let n = i + 1; n < L.length; n++) { const b = L[n], dx = b.x - a.x, dy = b.y - a.y, s = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= s * s) continue;
        const d = Math.sqrt(d2) || .01, o = (s - d) / d, q = .5 - .3 * clamp(-dy / s, 0, 1); a.x -= dx * o * q; a.y -= dy * o * q; b.x += dx * o * (1 - q); b.y += dy * o * (1 - q); } }
      for (const b of L) { b.x = clamp(b.x, lo + b.r, hi - b.r); if (b.y > fl - b.r) { b.y = fl - b.r; b.px += (b.x - b.px) * .2; } } }
    for (const b of L) { const m = 6; b.px = b.x - clamp(b.x - b.px, -m, m); b.py = b.y - clamp(b.y - b.py, -m, 9); } }
  for (const p of pops) { p.x += p.vx; p.y += p.vy; p.vy += .15; p.a -= .028; } pops = pops.filter(p => p.a > 0);
}
// the answer bins from today's game: dark glass wells with a soft glow of their colour. Nothing is drawn over the balls.
function drawJars() {
  const c = jx, tot = cnt[0] + cnt[1]; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, JW, JH); c.textBaseline = 'alphabetic';
  jars.forEach((j, k) => {
    const right = !open && QS[qi][1] === k, wrong = !open && !right, rr = (i = 0) => { c.beginPath(); c.roundRect(j.x + i, j.y + i, j.w - i * 2, j.h - i * 2, 18); };
    c.save(); c.globalAlpha = wrong ? .4 : 1; rr(); c.fillStyle = 'rgba(6,8,9,.66)'; c.fill();
    let g = c.createLinearGradient(0, j.y, 0, j.y + j.h); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(.12, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(232,226,214,.04)'); c.fillStyle = g; c.fill();
    g = c.createRadialGradient(j.x + j.w / 2, j.y + j.h, 0, j.x + j.w / 2, j.y + j.h, Math.max(j.w, j.h) * .85); g.addColorStop(0, `rgba(${COL[k]},${right ? .5 : .28})`); g.addColorStop(1, `rgba(${COL[k]},0)`); c.fillStyle = g; c.fill();
    g = c.createLinearGradient(0, j.y, 0, j.y + j.h); g.addColorStop(0, 'rgba(245,239,230,.10)'); g.addColorStop(1, 'rgba(245,239,230,.34)'); rr(.75); c.lineWidth = right || pick === k ? 2.5 : 1.25; c.strokeStyle = right ? `rgb(${['169,188,208', '224,154,98'][k]})` : pick === k ? '#E7C39B' : g; c.stroke();
    ball(c, k, j.x + 25, j.y + 25, 12); c.textAlign = 'center'; c.fillStyle = '#121516'; c.font = '700 12px "DM Sans",sans-serif'; c.fillText(k + 1, j.x + 25, j.y + 29.5);
    c.textAlign = 'left'; c.fillStyle = '#F2E8DC'; c.font = '600 17px "DM Sans",sans-serif'; c.fillText(k ? 'Fake' : 'Fact', j.x + 46, j.y + 31);
    const pct = tot ? Math.round(cnt[0] / tot * 100) : 0, pt = (k ? 100 - pct : pct) + '%', tint = ['#A9BCD0', '#E09A62'][k];
    if (tot) { c.fillStyle = tint; if (small) { c.font = '600 17px "DM Sans",sans-serif'; c.fillText(pt, j.x + 46, j.y + 54); const w = c.measureText(pt).width; c.font = '500 14px "DM Sans",sans-serif'; c.fillStyle = '#C4BBAE'; c.fillText(cnt[k] + ' votes', j.x + 54 + w, j.y + 54); }
      else { c.textAlign = 'right'; c.font = '600 38px "DM Sans",sans-serif'; c.fillText(pt, j.x + j.w - 16, j.y + 44); c.font = '500 14px "DM Sans",sans-serif'; c.fillStyle = '#C4BBAE'; c.fillText(cnt[k] + ' votes', j.x + j.w - 16, j.y + 64); } }
    c.restore();
  });
  for (const b of balls) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(b.x, b.y + b.r * .5, b.r * .95, b.r * .6, 0, 0, 7); c.fill(); }
  for (const b of balls) vote(c, b);
  for (const p of pops) { c.globalAlpha = p.a; ball(c, p.k, p.x, p.y, p.r); } c.globalAlpha = 1;
}
const show = () => { $('sYou').textContent = score[0]; $('sChat').textContent = score[1]; $('secs').textContent = Math.ceil(left); $('clock').style.setProperty('--p', left / SECS); };
function start(fill) { const q = QS[qi]; balls = []; cnt = [0, 0]; pops = []; left = SECS; pick = -1; open = true; drop = 0; $('q').textContent = q[0]; $('rNo').textContent = `Round ${no} of 5`; $('note').textContent = 'Tap Fact or Fake before the clock runs out.';
  $('lampYou').classList.remove('on'); $('lampChat').classList.remove('on'); for (const k of [0, 1]) $('p' + k).className = '';
  if (fill) { for (let i = 0; i < 30; i++) { add(Math.random() < .55 ? 0 : 1); for (let s = 0; s < 14; s++) phys(); } for (let s = 0; s < 90; s++) phys(); left = 12; } show(); $('next').textContent = 'Reveal now'; }
function choose(k) { if (!open) return; pick = k; for (const i of [0, 1]) $('p' + i).className = i === k ? 'mine' : ''; $('note').textContent = `You picked ${k ? 'Fake' : 'Fact'}. Chat is still voting.`; left = Math.min(left, 4); show(); }
function reveal() { open = false; left = 0; const [, a, why] = QS[qi], chat = cnt[a] > cnt[1 - a], you = pick === a; if (you) score[0]++; if (chat) score[1]++;
  $('lampYou').classList.toggle('on', you); $('lampChat').classList.toggle('on', chat); $('p' + a).className = 'right'; $('p' + (1 - a)).className = 'wrong';
  $('note').textContent = `${a ? 'Fake' : 'Fact'}. ${why} ${you && chat ? 'You both got it.' : you ? 'Point to you.' : chat ? 'Point to chat.' : 'Nobody got it.'}`;
  if (!still) for (const b of balls) if (b.k !== a) for (let i = 0; i < 4; i++) pops.push({ k: b.k, x: b.x, y: b.y, vx: rnd(-3, 3), vy: rnd(-4, 1), a: 1, r: rnd(2, 4) });
  for (const b of balls) if (b.k === a) b.py = b.y + rnd(1, 5); balls = balls.filter(b => b.k === a); show(); $('next').textContent = no < 5 ? 'Next question' : 'Play again'; }
function tickRound(dt) { if (!open) return; left -= dt; drop -= dt; if (drop < 0 && balls.length < 60 && left > .8) { const [, a, , p] = QS[qi]; add(Math.random() < p ? a : 1 - a); drop = rnd(.08, .36); } if (left <= 0) reveal(); else show(); }
$('p0').onclick = () => choose(0); $('p1').onclick = () => choose(1);
$('next').onclick = () => { if (open) { reveal(); if (still) drawJars(); return; } qi = (qi + 1) % QS.length; if (++no > 5) { no = 1; score = [0, 0]; } start(still); if (still) drawJars(); };
addEventListener('keydown', e => { if (seen.jars && (e.key === '1' || e.key === '2')) choose(+e.key - 1); });

/* ---------- small set pieces ---------- */
function terrazzo() { const cv = $('terrazzo'), w = cv.clientWidth, h = cv.clientHeight, c = cv.getContext('2d'), d = Math.min(DPR, 1.5); cv.width = w * d; cv.height = h * d; c.scale(d, d); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, col = ['#B76935', '#8a4d26', '#7F95AD', '#2a2320', '#C9AE8E', '#fffaf0'];
  for (let i = w * h / 520; i > 0; i--) { const x = r() * w, y = r() * h, z = 2 + r() * r() * 11, n = 4 + (r() * 3 | 0), o = r() * 6; c.fillStyle = col[r() * col.length | 0]; c.beginPath(); for (let k = 0; k < n; k++) { const a = o + k / n * 6.283, q = z * (.6 + r() * .5); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .8); } c.fill(); } }
function mosaic() { const cv = $('mosaic'), w = cv.clientWidth, h = cv.clientHeight, s = clamp(w / 118, 4.6, 11), nx = Math.ceil(w / s), ny = Math.round(h / s), t = document.createElement('canvas'), a = t.getContext('2d', { willReadFrequently: true }); t.width = nx * 4; t.height = ny * 4;
  let f = ny * 4 * .62; a.textAlign = 'center'; a.textBaseline = 'alphabetic'; a.font = `700 ${f}px "DM Sans",sans-serif`; f *= Math.min(1, nx * 4 * .8 / a.measureText('MIZAVO').width); a.font = `700 ${f}px "DM Sans",sans-serif`; a.fillText('MIZAVO', nx * 2, ny * 2 + f * .35);
  const D = a.getImageData(0, 0, t.width, t.height).data, c = cv.getContext('2d'); cv.width = w * DPR; cv.height = h * DPR; c.scale(DPR, DPR); c.fillStyle = '#17120e'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let on = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) on += D[((y * 4 + j) * t.width + x * 4 + i) * 4 + 3]; on = on / 4080 > .5; const e = Math.min(y, ny - 1 - y), z = Math.random();
    c.fillStyle = on ? ['#7a3f1c', '#8f4f27', '#A8622F'][z * 3 | 0] : e === 1 || e === 3 ? '#1b1512' : e === 2 ? ((x & 1) ? '#7F95AD' : '#E8DCCB') : ['#E8DCCB', '#DDCDB8', '#EFE5D6', '#D3C1AA'][z * 4 | 0]; c.beginPath(); c.roundRect(x * s + .5, y * s + .5, s - 1, s - 1, s * .16); c.fill(); }
  const g = c.createRadialGradient(w / 2, h * .4, 0, w / 2, h * .4, w * .62); g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, 'rgba(20,10,4,.62)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
$('holes').innerHTML = [1, 1, 0, 1, 1, 1, 1, 0, 1, 1].map(b => `<i class="${b ? 'b' : ''}"></i>`).join('');
{ const cs = ['bB', 'bO'], out = ['<ellipse cx="100" cy="187" rx="72" ry="5" fill="#000" opacity=".5"/>']; let i = 0;
  [[172, 4, 0], [148, 3, 15], [124, 4, 0], [100, 3, 15]].forEach(([y, n, o]) => { for (let k = 0; k < n; k++, i++) { const x = 58 + o + k * 28, m = i % 4; out.push(`<circle cx="${x}" cy="${y - 4}" r="14" fill="url(#${cs[i % 2]})"/>`); if (m === 1) out.push(`<path d="M${x - 13} ${y - 8}h26v7h-26z" fill="#F2E8DC"/>`); if (m === 2) out.push(`<g fill="#F2E8DC"><circle cx="${x - 5}" cy="${y - 7}" r="3"/><circle cx="${x + 5}" cy="${y - 2}" r="3"/><circle cx="${x - 2}" cy="${y + 4}" r="2.4"/></g>`); if (m === 3) out.push(`<path d="M${x} ${y - 13}l2.6 6 6.4.5-5 4 1.6 6.3L${x} ${y + 1}l-5.6 2.8 1.6-6.3-5-4 6.4-.5z" fill="#E7C39B"/>`); } });
  out.push('<path d="M38 62h124v106a18 18 0 0 1-18 18H56a18 18 0 0 1-18-18z" fill="url(#cloche)" stroke="#F2E8DC" stroke-opacity=".5" stroke-width="2"/>' + Array.from({ length: 8 }, (_, i) => `<path d="M${51 + i * 14} 64v120" stroke="#fff" stroke-opacity=".16" stroke-width="2"/>`).join('') + '<rect x="34" y="42" width="132" height="20" rx="6" fill="url(#tinO)"/><circle cx="100" cy="34" r="10" fill="url(#bO)"/>'); $('skinJar').innerHTML = out.join(''); }


/* ---------- run ---------- */
const seen = { hero: true, jars: false }, io = new IntersectionObserver(es => es.forEach(e => seen[e.target === hero ? 'hero' : 'jars'] = e.isIntersecting), { threshold: 0 }); io.observe(hero); io.observe(jc);
let lw = 0; function layout(force) { materials(); if (!force && lw === innerWidth && H === hero.clientHeight) return; lw = innerWidth; fitHero(); fitJars(); terrazzo(); mosaic(); paint(); }
let clock = 6, last = 0, gt = 0, gd = Math.min(DPR, 1.75), slow = 0;
function paint() { if (glass) glass(W, wH, gd, clock); drawScale(sx, S, W, H, W / 2, base, scaleK()); drawJars(); }
function frame(t) { requestAnimationFrame(frame); const real = (t - last) / 1000, dt = Math.min(.05, real); last = t;
  if (seen.hero) { clock += dt; tickScale(dt); drawScale(sx, S, W, H, W / 2, base, scaleK()); if (glass && t - gt > 31) { gt = t; glass(W, wH, gd, clock); if (real > .045 && real < .5 && ++slow > 25 && gd > .8) { gd *= .75; slow = 0; } } }
  if (seen.jars) { tickRound(dt); phys(); drawJars(); } }
layout(true); start(true); paint();
if (document.fonts) document.fonts.ready.then(() => layout(true));
const ro = new ResizeObserver(() => layout()); ro.observe(document.body);
if (still) { S.n = 11; paint(); } else requestAnimationFrame(frame);
}
