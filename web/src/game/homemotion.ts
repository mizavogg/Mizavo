/* Mizavo — quiet motion on the homepage below the hero (Dec 24, 2026).
   The headline inks in word by word as you scroll, each block rises into place once, the lines between the games draw
   themselves and their answer balls drop in, and the footer's MIZAVO shows moving ribbed glass through its letters.
   Everything happens once and then rests. With reduced motion (or no script) the page is simply there. */
import { satinPanel } from '../lib/satin';

const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** Split a heading into words that can fade separately, keeping its line breaks and spaces. */
function words(h: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const n of [...h.childNodes]) {
    if (n.nodeType !== Node.TEXT_NODE) continue;
    const parts = (n.textContent || '').split(/(\s+)/).map((t) => {
      if (!t.trim()) return document.createTextNode(t);
      const s = document.createElement('span'); s.className = 'w'; s.textContent = t; out.push(s); return s;
    });
    n.replaceWith(...parts);
  }
  return out;
}

function inkIn(h: HTMLElement): void {
  const list = words(h); let queued = false;
  const paint = (): void => {
    queued = false;
    const r = h.getBoundingClientRect(), p = clamp((innerHeight * 0.9 - r.top) / (innerHeight * 0.5)) * (list.length + 1);
    list.forEach((w, i) => { w.style.opacity = String(0.16 + 0.84 * clamp(p - i)); });
    if (p >= list.length + 1) removeEventListener('scroll', ask);   // fully inked: it stays that way
  };
  const ask = (): void => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', ask, { passive: true }); paint();
}

function footWord(): void {
  const cv = document.getElementById('footWord') as HTMLCanvasElement | null, foot = cv?.parentElement;
  if (!cv || !foot) return;
  const ok = satinPanel(foot, cv, 52, (g, w) => {
    const font = (px: number): string => `700 ${px}px "DM Sans", system-ui, sans-serif`;
    let size = w / 4;
    for (let k = 0; k < 2; k++) {   // fit the letters' ink exactly to the band, edge to edge
      g.font = font(size); const m = g.measureText('MIZAVO');
      size *= w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    }
    g.font = font(size); const left = g.measureText('MIZAVO').actualBoundingBoxLeft;
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.fillText('MIZAVO', left, size * 0.71);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(242,232,220,.08)'; g.fillText('MIZAVO', left, size * 0.71);   // so no letter goes fully dark
  });
  if (!ok) cv.remove();
}

export function startHomeMotion(): void {
  footWord();
  const root = document.querySelector<HTMLElement>('.launch'); if (!root) return;
  const all = <T extends HTMLElement>(q: string): T[] => [...root.querySelectorAll<T>(q)];
  all('.steps li').forEach((li) => {
    li.querySelectorAll<HTMLElement>('.key').forEach((k, i) => k.style.setProperty('--i', String(i)));
  });
  all('.dots i').forEach((k, i) => k.style.setProperty('--i', String(i)));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('mo');

  const seen = new IntersectionObserver((list) => list.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); }
  }), { rootMargin: '0px 0px -12% 0px' });
  const rise = (q: string, step = 0): void => all(q).forEach((n, i) => { n.classList.add('rv'); n.style.setProperty('--d', (i * step).toFixed(2) + 's'); seen.observe(n); });
  rise('.paperIn > .eyebrow'); rise('.paper .lede'); rise('.homeRound'); rise('.launchHow'); rise('.homeDaily');
  rise('.soon > *:not(ul)'); rise('.soonList li', 0.12); rise('.footBrand'); rise('.footCols > div', 0.1);
  all('.steps li, .dots').forEach((n) => seen.observe(n));
  const h = root.querySelector<HTMLElement>('.display'); if (h) inkIn(h);

  // point at (or tap) a game and its answer balls hop once
  all('.steps li').forEach((li) => {
    const hop = (): void => { if (li.classList.contains('in')) li.classList.add('hop'); };
    li.addEventListener('pointerenter', hop);
    li.addEventListener('animationend', (e) => { if (e.animationName === 'ballHop' && e.target === li.querySelector('.key:last-child')) li.classList.remove('hop'); });
  });
}
