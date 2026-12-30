/* Mizavo — the picture people share after the daily challenge (build 110): their score over ribbed glass, with one ball
   per right answer piled up in it. Drawn in the browser, nothing is uploaded. The colors are shuffled, so a posted
   picture never shows which answer went with which question. */
import { shade } from '../game/state';
import { Marbles } from './marbles';
import { SITE_HOST } from './site';
import { shuffle } from './dom';

export interface Result { day: string; correct: number; points: number; best: number; colors: string[] }
const W = 1080, H = 1350, R = 134, TEXT_END = 510;
type Stops = [number, string][];

/** The moving glass from the page (lib/ribbed.ts), as one still at picture size. The copper is stronger for a better score. */
function ribs(g: CanvasRenderingContext2D, heat: number): void {
  const L = document.createElement('canvas'); L.width = W / 2; L.height = H / 2; const l = L.getContext('2d')!;
  l.fillStyle = '#151819'; l.fillRect(0, 0, L.width, L.height);
  const blob = (x: number, y: number, rx: number, ry: number, stops: Stops) => { l.save(); l.translate(x * L.width, y * L.height); l.scale(rx * L.width, ry * L.height); const k = l.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(([a, c]) => k.addColorStop(a, c)); l.fillStyle = k; l.fillRect(-1, -1, 2, 2); l.restore(); };
  blob(.8, .5, .5, .55, [[0, `rgba(214,138,82,${.35 + .5 * heat})`], [.4, `rgba(183,105,53,${.3 + .45 * heat})`], [1, 'rgba(111,82,59,0)']]);
  blob(.5, 1.05, .95, .3 + .5 * heat, [[0, `rgba(240,160,95,${.8 * heat})`], [.45, `rgba(183,105,53,${.6 * heat})`], [1, 'rgba(183,105,53,0)']]);
  blob(.1, .25, .35, .4, [[0, 'rgba(127,149,173,.38)'], [1, 'rgba(127,149,173,0)']]);
  let seed = 7; const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let x = 0; x < W;) {
    const w = 44 + rand() * 26, k = 1.3 + rand() * .5;
    for (let i = 0; i < 16; i++) { const u = (i + .5) / 8 - 1, sx = x + w / 2 - Math.sin(u * Math.PI / 2) * w * .62 * k; g.drawImage(L, Math.max(0, Math.min(L.width - 2, sx / 2)), 0, 1.5, L.height, x + i / 16 * w, 0, w / 16 + 1, H); }
    const e = g.createLinearGradient(x, 0, x + w, 0);
    ([[0, 'rgba(0,0,0,.4)'], [.08, 'rgba(242,232,220,.05)'], [.2, 'rgba(242,232,220,.12)'], [.32, 'rgba(242,232,220,.02)'], [.6, 'rgba(0,0,0,0)'], [.85, 'rgba(0,0,0,.16)'], [1, 'rgba(0,0,0,.48)']] as Stops).forEach(([a, c]) => e.addColorStop(a, c));
    g.fillStyle = e; g.fillRect(x, 0, w, H); x += w;
  }
}
function ball(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string): void {
  const s = shade(c); g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = r * .35; g.shadowOffsetY = r * .14;
  const k = g.createRadialGradient(x - r * .35, y - r * .4, r * .08, x, y, r); k.addColorStop(0, s.hi); k.addColorStop(.45, s.base); k.addColorStop(1, s.lo);
  g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore();
}
/** The game's own ball physics decides where the balls end up; a rare pile that would reach the text is dropped again. */
function pile(colors: string[]) {
  let balls = Marbles.pile(shuffle(colors), W, H, R);
  for (let i = 0; i < 6 && balls.some((b) => b.y - R < TEXT_END); i++) balls = Marbles.pile(shuffle(colors), W, H, R);
  return balls;
}
export async function resultPicture(v: Result): Promise<File> {
  await Promise.all([document.fonts.load('500 40px Newsreader'), document.fonts.load('700 40px "DM Sans"')]);
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!; cv.width = W; cv.height = H;
  ribs(g, v.correct / 10);
  const dark = g.createLinearGradient(0, 0, 0, H * 0.72);   // darker behind the words
  dark.addColorStop(0, 'rgba(14,17,18,.94)'); dark.addColorStop(0.6, 'rgba(14,17,18,.8)'); dark.addColorStop(1, 'rgba(14,17,18,.12)');
  g.fillStyle = dark; g.fillRect(0, 0, W, H);
  for (const b of pile(v.colors)) ball(g, b.x, b.y, R, b.color);

  const sans = '"DM Sans", system-ui, sans-serif', X = 84;
  const text = (t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  text('Mizavo', X, 114, `700 48px ${sans}`, '#F2E8DC');
  text(`Daily challenge · ${v.day}`, W - X, 114, `500 34px ${sans}`, '#CFC7BB', 'right');
  const score = `${v.correct} out of 10`; let size = 190;
  do g.font = `500 ${size}px Newsreader, Georgia, serif`; while (g.measureText(score).width > W - X * 2 && (size -= 6) > 90);   // "10 out of 10" is wider
  text(score, X - 6, 330, g.font, '#F2E8DC');
  text(`${v.points.toLocaleString('en-US')} points · best streak ${v.best}`, X, 424, `500 42px ${sans}`, '#E09A62');
  text(`Play today's ten at ${SITE_HOST}/solo`, X, 492, `500 36px ${sans}`, '#F2E8DC');
  // toDataURL, not toBlob: toBlob waits for the browser to be idle, which took 2 to 4 seconds with the glass moving
  const raw = atob(cv.toDataURL('image/png').split(',')[1]), bytes = new Uint8Array(raw.length);
  if (!raw.length) throw new Error('no picture');
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new File([bytes], 'mizavo-daily.png', { type: 'image/png' });
}
