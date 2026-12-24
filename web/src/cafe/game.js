/* Mizavo café gameplay screen (test design). It follows the rules of the real game in src/game/flow.ts:
   chat's answers can stay hidden until the streamer picks, the streamer's pick stays secret until the reveal,
   the clock leaves 3 seconds for late answers, and the last round counts double. Viewers and questions are samples. */
import { $, still, DPR, rnd, clamp, GLASS, program, materials, ball, PICS, slots, drawScale } from './kit.js';

const FF = [['Octopuses have three hearts.', 0, 'Two hearts pump blood to the gills and one pumps it to the rest of the body.'],
  ['The Great Wall of China is visible from the Moon with the naked eye.', 1, 'From the Moon it is far too narrow to make out.'],
  ['Sound travels faster in water than in air.', 0, 'It moves a little over four times faster in water.']].map(([q, a, why]) => ({ type: 'ff', q, a, why, opts: ['Fact', 'Fake'] }));
const OOO = [[['Venus', 'Saturn', 'The Moon', 'Mars'], 2, 'The other three are planets. The Moon orbits a planet.'],
  [['Dolphin', 'Whale', 'Seal', 'Shark'], 3, 'A shark is a fish. The other three are mammals.'],
  [['Violin', 'Trumpet', 'Guitar', 'Cello'], 1, 'The trumpet is a brass instrument. The other three have strings.']].map(([opts, a, why]) => ({ type: 'ooo', q: "Which one doesn't belong?", a, why, opts }));
const GAMES = { ff: FF, ooo: OOO, mix: [FF[0], OOO[0], FF[1], OOO[1], FF[2]] }, SECS = 20, LATE = 3, CREAM = 4;
const NAMES = 'pixelpanda turbo_llama sleepygoblin cosmicwizard lowkeytaco salty_owl spicygecko frostyninja chaoticwaffle silentotter megakoala luckyyeti sneaky_muffin fuzzycomet hyperbadger retronoodle neonraven tinypickle grumpyfalcon goldenmochi pixel_taco turbowaffle sleepyotter cosmicyeti lowkey_comet saltynoodle spicyraven frostypickle chaosfalcon silentmochi megapanda luckyllama sneakygoblin fuzzywizard hyper_owl retrogecko neonninja tinykoala grumpymuffin goldenbadger owlish_kay tacotues wafflecat yetisteps mochibyte ravenloaf cometkid geckojazz'.split(' ');
const viewers = NAMES.map((name, i) => ({ name, pic: i % 5 === 4 ? -1 : i % PICS.length, pts: 0, streak: 0 }));

const body = document.body, cv = $('cv'), cx = cv.getContext('2d'), params = new URLSearchParams(location.search);
let mode = GAMES[params.get('mode')] ? params.get('mode') : 'ff', phase = 'menu', rounds = [], idx = 0, R = null, score = [0, 0], pick = -1, left = SECS, blind = true;
let W = 0, H = 0, phone = false, bins = [], pool = null, open = 1, balls = [], bits = [], tags = [], cnt = [], queue = [], glow = [], revealAt = 0, lift = 0;
const hidden = () => blind && pick < 0 && (phase === 'vote' || phase === 'late');
const setPhase = p => { phase = body.dataset.phase = p; };

/* ---------- layout ---------- */
function layout() {
  materials(); body.classList.toggle('cam', $('cam').checked && innerWidth >= 1100);
  RW = room.clientWidth; RH = room.clientHeight; if (still || phase === 'menu') drawRoom();
  if (phase === 'final') return fitFinal();
  if (!R || phase === 'menu') return;
  W = cv.clientWidth; H = cv.clientHeight; phone = innerWidth <= 640; cv.width = W * DPR; cv.height = H * DPR; place(); fitQuestion();
}
/** open: 1 while chat's answers wait in the tray, easing to 0 once the streamer picks and the bins take the whole case. */
function place() {
  const n = R.opts.length, pad = phone ? 8 : 16, gap = phone ? 8 : W < 800 ? 12 : 22, tray = H * (phone && n > 2 ? .42 : .56), top = pad + tray * open;
  pool = { x: pad, y: pad, w: W - pad * 2, h: Math.max(20, tray - pad), head: phone ? 26 : 30 };
  const cols = phone ? 2 : n, rows = n / cols, bw = (W - pad * 2 - gap * (cols - 1)) / cols, bh = (H - top - pad - gap * (rows - 1)) / rows, head = phone ? (n > 2 ? 50 : 56) : Math.min(58, bh * .34);
  bins = R.opts.map((_, i) => ({ x: pad + (i % cols) * (bw + gap), y: top + (i / cols | 0) * (bh + gap), w: bw, h: bh, head }));
  [...$('tap').children].forEach((b, i) => { const r = bins[i]; b.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; });
}
function fitQuestion() { const q = $('q'), box = $('bMain'); if (phase === 'reveal') return; let f = phone ? 34 : clamp(innerWidth * .04, 34, 76); do { q.style.fontSize = f + 'px'; f -= 2; } while (f > 18 && q.offsetHeight > box.clientHeight - 20); }

/* ---------- balls ---------- */
const home = b => b.k < 0 ? pool : bins[b.k];
function spot(to) { const r = to < 0 ? pool : bins[to]; return [r.x + r.w / 2 + (Math.random() + Math.random() - 1) * (r.w / 2 - 24), r.y + Math.min(r.head + 8, r.h * .5)]; }
function send(b, to, wait = 0) { const [x, y] = spot(to); b.fly = { x0: b.x, y0: b.y, x, y, up: Math.min(b.y, y) - rnd(20, 60), t: -wait }; b.k = to; }
function spawn(v, choice) { // out of the copper spout under the board
  const b = { v, choice, x: W / 2, y: -14, px: 0, py: 0, r: 11, k: -1, face: v.pic }; send(b, hidden() ? -1 : choice); b.fly.up = 4; balls.push(b); cnt[choice]++;
  if (!phone && !hidden() && !tags.some(t => t.k === choice)) tags.push({ text: v.name, x: b.fly.x, y: b.fly.y + 14, t: 0, k: choice });
}
function phys(dt) {
  for (const b of balls) { const f = b.fly; if (!f) continue; f.t += dt / .6; if (f.t < 0) continue; if (f.t >= 1) { b.x = f.x; b.y = f.y; b.px = b.x + rnd(-1, 1); b.py = b.y - 2; b.fly = null; if (b.k >= 0) glow[b.k] = 1; continue; }
    const e = f.t * f.t * (3 - 2 * f.t), u = 1 - e; b.x = u * f.x0 + e * f.x; b.y = u * u * f.y0 + 2 * u * e * f.up + e * e * f.y; }
  for (let k = -1; k < bins.length; k++) { const L = balls.filter(b => b.k === k && !b.fly); if (!L.length) continue; const j = k < 0 ? pool : bins[k];
    // as big as the space allows: pictures have to be readable on a stream
    const n = Math.max(L.length, 7), room = j.h - j.head, tr = clamp(Math.min(Math.sqrt(j.w * room * .47 / (Math.PI * n)), room / 2.2), 8, phone ? 20 : W > 1300 ? 38 : 30), lo = j.x + 4, hi = j.x + j.w - 4, fl = j.y + j.h - 4;
    for (const b of L) { b.r += (tr * (b.you ? 1.3 : 1) - b.r) * .07; const vx = clamp((b.x - b.px) * .96, -7, 7), vy = clamp((b.y - b.py) * .985 + .32, -10, 10); b.px = b.x; b.py = b.y; b.x += Math.abs(vx) < .02 ? 0 : vx; b.y += vy; }
    L.sort((a, b) => b.y - a.y);
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < L.length; i++) { const a = L[i]; for (let m = i + 1; m < L.length; m++) { const b = L[m], dx = b.x - a.x, dy = b.y - a.y, s = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= s * s) continue;
        const d = Math.sqrt(d2) || .01, o = (s - d) / d, q = .5 - .3 * clamp(-dy / s, 0, 1); a.x -= dx * o * q; a.y -= dy * o * q; b.x += dx * o * (1 - q); b.y += dy * o * (1 - q); } }
      for (const b of L) { b.x = clamp(b.x, lo + b.r, hi - b.r); if (b.y > fl - b.r) { b.y = fl - b.r; b.px += (b.x - b.px) * .2; } } }
    for (const b of L) { b.px = b.x - clamp(b.x - b.px, -6, 6); b.py = b.y - clamp(b.y - b.py, -7, 9); } }
  for (const b of balls) if (b.pop != null && !b.fly && (b.pop -= dt) < 0) { b.dead = true; for (let i = 0; i < 6; i++) bits.push({ k: b.you ? 1 : b.k, x: b.x, y: b.y, vx: rnd(-3.5, 3.5), vy: rnd(-4, 1), a: 1, r: rnd(2, 4.5) }); }
  balls = balls.filter(b => !b.dead);
  for (const p of bits) { p.x += p.vx; p.y += p.vy; p.vy += .15; p.a -= .028; } bits = bits.filter(p => p.a > 0);
  for (const t of tags) t.t += dt / 1.4; tags = tags.filter(t => t.t < 1); glow = glow.map(g => g * .94);
  const want = hidden() ? 1 : 0; if (open !== want) { open += (want - open) * .09; if (Math.abs(open - want) < .004) open = want; const was = bins; place(); for (const b of balls) if (b.k >= 0 && b.fly) b.fly.y += bins[b.k].y - was[b.k].y; }
}

/* ---------- drawing ---------- */
const RGB = ['127,149,173', '193,112,58', '143,179,154', '169,155,201'], TINT = ['#B5C8DC', '#EDA66C', '#AFD3BA', '#CBBDE8'], F = (w, s) => `${w} ${s}px "DM Sans",sans-serif`;
const showSplit = () => !hidden();
function draw() {
  const c = cx, tot = cnt.reduce((a, b) => a + b, 0), done = phase === 'reveal'; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); c.textBaseline = 'alphabetic';
  const rr = (r, i, q = 16) => { c.beginPath(); c.roundRect(r.x + i, r.y + i, r.w - i * 2, r.h - i * 2, q); };
  if (open > .02) { // the tray: chat's hidden answers wait here
    c.globalAlpha = open; rr(pool, 0); c.fillStyle = 'rgba(6,8,9,.55)'; c.fill(); const g = c.createLinearGradient(0, pool.y + pool.h - 5, 0, pool.y + pool.h); g.addColorStop(0, '#E7A871'); g.addColorStop(1, '#6b3516'); c.save(); c.clip(); c.fillStyle = g; c.fillRect(pool.x, pool.y + pool.h - 4, pool.w, 4); c.restore();
    c.fillStyle = '#D3C7B8'; c.font = F(500, phone ? 14 : 16); c.textAlign = 'left'; c.fillText(tot || phase !== 'vote' ? (phone ? 'Hidden until you pick' : "Chat's answers stay hidden until you pick") : 'Waiting for chat…', pool.x + 14, pool.y + (phone ? 19 : 23));
    c.textAlign = 'right'; if (tot) c.fillText(tot + (tot === 1 ? ' vote' : ' votes'), pool.x + pool.w - 14, pool.y + (phone ? 19 : 23)); c.globalAlpha = 1; }
  bins.forEach((j, k) => {
    const right = done && R.a === k, wrong = done && !right; c.save(); if (right) c.translate(0, -lift); c.globalAlpha = wrong ? .4 : 1;
    rr(j, 0); c.fillStyle = 'rgba(6,8,9,.68)'; c.fill();
    const g = c.createRadialGradient(j.x + j.w / 2, j.y + j.h, 0, j.x + j.w / 2, j.y + j.h, Math.max(j.w, j.h) * .85); g.addColorStop(0, `rgba(${RGB[k]},${right ? .6 : .26 + .2 * (glow[k] || 0)})`); g.addColorStop(1, `rgba(${RGB[k]},0)`); c.fillStyle = g; c.fill();
    rr(j, .75); c.lineWidth = right ? 3 : 1.25; const e = c.createLinearGradient(0, j.y, 0, j.y + j.h); e.addColorStop(0, 'rgba(245,239,230,.12)'); e.addColorStop(1, 'rgba(245,239,230,.36)'); c.strokeStyle = right ? '#FFE3BC' : e; c.stroke();
    const y = j.y + (phone ? 25 : 27); let tx = j.x + 44; ball(c, k, j.x + 25, y, phone ? 12 : 14); c.fillStyle = '#121516'; c.font = F(700, phone ? 13 : 15); c.textAlign = 'center'; c.fillText(k + 1, j.x + 25, y + 5); c.textAlign = 'left';
    if (phone) { c.fillStyle = '#F2E8DC'; let f = 17; do c.font = F(600, f--); while (c.measureText(R.opts[k]).width > j.w - 54 && f > 11); c.fillText(R.opts[k], tx, y + 6); }
    if (showSplit() && tot) { const p = Math.round(cnt[k] / tot * 100) + '%', v = cnt[k] + (cnt[k] === 1 ? ' vote' : ' votes');
      if (phone) { c.font = F(600, 17); c.fillStyle = TINT[k]; c.fillText(p, tx, y + 27); const w = c.measureText(p).width; c.font = F(500, 14); c.fillStyle = '#D3C7B8'; c.fillText(v, tx + w + 7, y + 27); }
      else { const f = clamp(j.w * .11, 26, 42); c.textAlign = 'right'; c.font = F(600, f); c.fillStyle = TINT[k]; c.fillText(p, j.x + j.w - 14, j.y + f + 2); c.textAlign = 'left'; c.font = F(500, 16); c.fillStyle = '#D3C7B8'; c.fillText(v, tx + 4, y + 6); } }
    c.restore(); });
  for (const b of balls) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(b.x, b.y + b.r * .5, b.r * .95, b.r * .6, 0, 0, 7); c.fill(); }
  for (const b of balls) { const hid = b.k < 0, k = hid ? CREAM : b.k, y = b.y - (done && b.k === R.a && !b.fly ? lift : 0);
    if (b.you) { ball(c, 1, b.x, y, b.r); c.strokeStyle = '#FFE3BC'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, y, b.r + 1, 0, 7); c.stroke(); c.fillStyle = '#fff6ea'; c.textAlign = 'center'; c.font = F(700, b.r * .72); c.shadowColor = '#3f1f0e'; c.shadowBlur = 4; c.fillText('You', b.x, y + b.r * .25); c.shadowBlur = 0; }
    else if (b.face < 0) ball(c, k, b.x, y, b.r); else c.drawImage(PICS[b.face][k], b.x - b.r, y - b.r, b.r * 2, b.r * 2); }
  for (const p of bits) { c.globalAlpha = p.a; ball(c, p.k, p.x, p.y, p.r); } c.globalAlpha = 1;
  c.textAlign = 'center'; c.font = F(600, 14); for (const t of tags) { c.globalAlpha = 1 - t.t * t.t; c.fillStyle = t.k === CREAM ? '#F2E8DC' : TINT[t.k]; c.shadowColor = '#000'; c.shadowBlur = 5; c.fillText(t.text, clamp(t.x, 60, W - 60), t.y - t.t * 14 + 6); } c.shadowBlur = 0; c.globalAlpha = 1;
  // the spout chat's balls drop from
  const m = c.createLinearGradient(W / 2 - 24, 0, W / 2 + 24, 0); m.addColorStop(0, '#5b2e15'); m.addColorStop(.3, '#E7A871'); m.addColorStop(1, '#4a2410'); c.fillStyle = m; c.beginPath(); c.moveTo(W / 2 - 24, 0); c.lineTo(W / 2 + 24, 0); c.lineTo(W / 2 + 18, 8); c.lineTo(W / 2 - 18, 8); c.fill();
}

/* ---------- a round ---------- */
const LOCKED = "You're locked in. Nobody can see which one.", kbd = n => `<kbd>${n}</kbd>`;
function startGame() { rounds = GAMES[mode]; idx = 0; score = [0, 0]; blind = $('blind').checked; for (const v of viewers) v.pts = v.streak = 0; startRound(); }
function startRound() {
  R = rounds[idx]; pick = -1; left = SECS; balls = []; bits = []; tags = []; glow = []; cnt = R.opts.map(() => 0); open = blind ? 1 : 0; lift = 0; setPhase('vote'); const last = idx === rounds.length - 1;
  $('gMode').textContent = R.type === 'ff' ? 'Fact or Fake' : 'Odd One Out'; $('gRound').textContent = last ? 'Final round, 2 points' : `Round ${idx + 1} of ${rounds.length}`; $('q').textContent = R.q; body.dataset.type = R.type;
  $('note').innerHTML = R.type === 'ff' ? `Chat: type ${kbd(1)} for Fact or ${kbd(2)} for Fake` : `Chat: type ${kbd(1)} ${kbd(2)} ${kbd(3)} or ${kbd(4)}`;
  $('hint').textContent = 'Your turn. Pick an answer.'; $('next').textContent = 'Reveal now'; said = ''; for (const l of ['lampYou', 'lampChat']) $(l).classList.remove('on', 'pop');
  const mk = (o, k) => { const b = document.createElement('button'); b.setAttribute('aria-label', `${k + 1}: ${o}`); b.onclick = () => choose(k); return b; };
  $('opts').className = 'opts'; $('opts').style.gridTemplateColumns = `repeat(${R.opts.length},minmax(0,1fr))`; $('opts').replaceChildren(...R.opts.map((o, k) => { const b = mk(o, k), i = document.createElement('i'); i.className = 'ball k' + k; i.style.fontStyle = 'normal'; i.textContent = k + 1; b.append(i, o); return b; })); $('tap').replaceChildren(...R.opts.map(mk));
  // most viewers lean toward one answer, as a real chat does; it isn't always the right one
  const fav = Math.random() < .62 ? R.a : Math.random() * R.opts.length | 0, pull = rnd(.4, .8);
  queue = [...viewers].sort(() => Math.random() - .5).slice(0, 34 + Math.random() * 14 | 0).map(v => ({ v, at: .6 + SECS * Math.pow(Math.random(), 1.35) * .98, c: Math.random() < pull ? fav : Math.random() * R.opts.length | 0 })).sort((a, b) => a.at - b.at);
  score.forEach((s, i) => $(i ? 'sChat' : 'sYou').textContent = s); layout(); showClock();
}
function showClock() { const s = Math.max(0, Math.ceil(left)); if ($('secs').textContent !== '' + s) { $('secs').textContent = s; $('clock').classList.toggle('low', s <= 5 && s > 0 && phase === 'vote'); } $('clock').style.setProperty('--p', clamp(left / SECS, 0, 1)); }
function choose(k) { if (phase !== 'vote' || pick >= 0) return; pick = k; $('opts').classList.add('locked'); $('hint').textContent = LOCKED; // the stream shows this screen, so the pick stays secret
  let w = 0; for (const b of balls) if (b.k < 0) { send(b, b.choice, w); w += .035; } }
let said = ''; const call = t => { if (t === said) return; said = t; if (t) { const b = document.createElement('b'); b.className = 'call'; b.textContent = t; $('hint').replaceChildren(b); } else if (phase === 'vote' && pick >= 0) $('hint').textContent = LOCKED; };
function tickRound(dt) {
  if (phase !== 'vote' && phase !== 'late') return; left -= dt; const t = SECS - left; while (queue[0] && (queue[0].at < t || (left < 0 && queue[0].at < t + .5))) { const q = queue.shift(); spawn(q.v, q.c); }
  if (phase === 'vote' && left <= 0) { setPhase('late'); $('opts').classList.add('locked'); call('Last answers…'); }
  else if (phase === 'vote') { const n = cnt.reduce((a, b) => a + b, 0), top = Math.max(...cnt) / n; call(pick >= 0 && n >= 12 && top >= .8 ? `Chat is ${Math.round(top * 100)}% sure` : ''); }
  if (phase === 'late' && left <= -LATE) return reveal(); showClock();
}
function reveal() {
  if (phase === 'reveal') return; if (hidden()) { let w = 0; for (const b of balls) if (b.k < 0) { send(b, b.choice, w); w += .015; } }
  setPhase('reveal'); call(''); left = 0; showClock(); revealAt = 0; const n = cnt.reduce((a, b) => a + b, 0), most = Math.max(...cnt), worth = idx === rounds.length - 1 ? 2 : 1, chat = n > 0 && cnt[R.a] === most && cnt.filter(x => x === most).length === 1, split = n > 0 && !chat && cnt[R.a] === most, you = pick === R.a, pct = n ? Math.round(cnt[R.a] / n * 100) : 0;
  if (you) score[0] += worth; if (chat) score[1] += worth;
  for (const b of balls) if (b.choice === R.a) { const v = b.v; v.streak++; v.pts += (100 + Math.min(5, v.streak - 1) * 20) * worth; if (!b.fly) b.py = b.y + rnd(1, 3); } else { b.v.streak = 0; b.pop = rnd(.5, 1.5); }
  if (pick >= 0) { const b = { you: true, v: { pts: 0 }, choice: pick, x: W / 2, y: -20, px: 0, py: 0, r: phone ? 17 : 24, k: pick }; send(b, pick, .35); b.fly.up = 4; if (!you) b.pop = 1.4; balls.push(b); }
  for (const box of ['opts', 'tap']) [...$(box).children].forEach((b, k) => b.classList.add(k === R.a ? 'right' : 'wrong'));
  $('head').textContent = you && chat ? 'You both got it' : you ? 'Point to you' : chat ? 'Point to chat' : split ? 'Chat was split' : pick < 0 && !n ? 'Nobody answered' : 'Everyone got fooled'; $('why').textContent = `${R.opts[R.a]}. ${R.why}`;
  $('note').textContent = `${pct}% of chat was right. ${pick < 0 ? "You didn't pick." : `You picked ${R.opts[pick]}.`}${worth > 1 && (you || chat) ? ' Worth 2.' : ''}`; $('hint').innerHTML = '<button class="quiet">Report this question</button>'; $('hint').firstChild.onclick = e => { e.target.textContent = 'Reported. Thank you'; e.target.disabled = true; };
  $('next').textContent = worth > 1 ? 'Final results' : 'Next question'; [[you, 'lampYou', 'sYou', 0], [chat, 'lampChat', 'sChat', 1]].forEach(([on, l, s, i]) => { $(l).classList.toggle('on', on); $(l).classList.toggle('pop', on); $(s).textContent = score[i]; });
}
function next() { if (phase === 'vote') { if (pick < 0) { $('hint').textContent = 'Pick an answer first, then you can reveal early.'; return; } reveal(); } else if (phase === 'late') reveal(); else if (phase === 'reveal') { if (++idx < rounds.length) startRound(); else finish(); } if (still) settle(); }

/* ---------- the end ---------- */
const S = { n: 0, tilt: 0, v: 0, fly: [] }; let FW = 0, FH = 0, goal = 0, wait = 0; const sc = $('scale'), sx = sc.getContext('2d');
function fitFinal() { FW = sc.clientWidth; FH = sc.clientHeight; sc.width = FW * DPR; sc.height = FH * DPR; paintScale(); }
function paintScale() { const k = Math.min(FW / 350, (FH - 14) / 205, 2.2); drawScale(sx, S, FW, FH, FW / 2, FH - 2, k); sx.fillStyle = '#FFF3E2'; sx.textAlign = 'center'; sx.shadowColor = '#000'; sx.shadowBlur = 10; sx.font = F(600, 30); sx.fillText(score[0], -98, -158 - S.tilt * 15); sx.fillText(score[1], 98, -158 + S.tilt * 15); sx.shadowBlur = 0; }
function finish() {
  setPhase('final'); goal = clamp((score[1] - score[0]) / 2, -1, 1); S.n = 0; S.tilt = -.6; S.v = 0; wait = .5; $('fTitle').textContent = score[0] > score[1] ? 'You outsmarted chat.' : score[1] > score[0] ? 'Chat wins. The crowd was right.' : 'Dead even. Rematch?';
  $('mvp').replaceChildren(...[...viewers].sort((a, b) => b.pts - a.pts).slice(0, 5).map(v => { const li = document.createElement('li'), p = document.createElement('canvas'), s = document.createElement('span'), b = document.createElement('b'); p.width = p.height = 128; v.pic < 0 ? ball(p.getContext('2d'), 0, 64, 64, 62) : p.getContext('2d').drawImage(PICS[v.pic][1], 0, 0); s.textContent = v.name; b.textContent = v.pts; li.append(p, s, b); return li; }));
  if (still) { S.n = 13; S.tilt = goal; } layout();
}
function tickFinal(dt) { wait -= dt; if (wait < 0 && S.n + S.fly.length < 13) { S.fly.push({ t: 0, i: S.n + S.fly.length }); wait = .12; } for (const f of S.fly) f.t += dt / .8; while (S.fly[0] && S.fly[0].t >= 1) { S.fly.shift(); S.n++; S.v += .4; }
  const target = S.n < 13 ? -.6 + (goal + .6) * S.n / 13 : goal; S.v += (target - S.tilt) * 26 * dt; S.v *= Math.exp(-3 * dt); S.tilt += S.v * dt; paintScale(); }

/* ---------- run ---------- */
const room = $('room'), paintRoom = program(room, GLASS); let RW = 0, RH = 0, clock = 6, last = 0, rt = 0; const drawRoom = () => paintRoom && RW && paintRoom(RW, RH, 1, clock);
function setMode(m) { mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === m)); }
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode)); setMode(mode); $('cam').onchange = () => layout(); if (params.has('cam')) $('cam').checked = true;
$('go').onclick = $('again').onclick = startGame; $('change').onclick = $('end').onclick = () => { setPhase('menu'); layout(); }; $('next').onclick = next;
addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey) return; if ('1234'.includes(e.key) && R && +e.key <= R.opts.length) choose(+e.key - 1); else if (e.key === 'Enter' && e.target === body) phase === 'menu' || phase === 'final' ? startGame() : next(); });
function settle() { if (!R || phase === 'final' || phase === 'menu') return; for (let i = 0; i < 160; i++) phys(1 / 60); draw(); }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t; clock += dt * .6; if (t - rt > 48) { rt = t; drawRoom(); } // the room moves slowly, so it is redrawn about 20 times a second
  if (phase === 'final') return tickFinal(dt); if (phase === 'menu') return; tickRound(dt); if (phase === 'reveal' && !still) { revealAt += dt; const k = revealAt / .28; lift = k < 1 ? 7 * (1 - (1 - k) ** 3) : 4 + 3 * Math.exp(-(revealAt - .28) * 6); } phys(dt); draw();
}
new ResizeObserver(() => layout()).observe(document.querySelector('.stage')); layout(); if (document.fonts) document.fonts.ready.then(() => layout());
if (still) setInterval(() => { if (phase === 'vote' || phase === 'late') { tickRound(.25); for (let i = 0; i < 15; i++) phys(1 / 60); draw(); } }, 250); else requestAnimationFrame(frame);
if (params.has('mode')) startGame();
