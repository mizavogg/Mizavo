/* Mizavo — the "trivia game to play with your Twitch chat" page (build 93).
   A landing page for people who search for that; the shared nav, a ribbed-glass hero, and two Log in buttons. */
import { initNav, startTwitchLogin } from '../lib/nav';
import { glassBoxes, ribbedGlass } from '../lib/ribbed';

initNav();
glassBoxes();
{ // the hero's window of moving ribbed glass (same light as the homepage round)
  const hero = document.getElementById('hero')!;
  ribbedGlass(hero, hero.querySelector<HTMLCanvasElement>('.rGlow')!, hero.querySelector<HTMLCanvasElement>('.rEdges')!, 5, (blob, _w, _h, s, c) => {
    blob(0.72 + 0.14 * s(0.00019), 0.5 + 0.22 * c(0.00025), 0.3, 0.75, [[0, '#d68a52'], [0.3, '#b76935'], [0.6, 'rgba(147,94,56,.5)'], [1, 'rgba(111,82,59,0)']]);
    blob(0.95 + 0.04 * c(0.00017, 1), 0.4 + 0.2 * s(0.00021, 2), 0.24, 0.6, [[0, '#8a6a52'], [0.45, 'rgba(110,98,84,.5)'], [1, 'rgba(92,77,60,0)']]);
  });
}
// "Log in with Twitch": after Twitch, come back to the homepage, where the game's settings open
for (const b of document.querySelectorAll<HTMLButtonElement>('.twitchLogin')) {
  b.onclick = async () => {
    b.disabled = true;
    try { await startTwitchLogin('/'); } catch { b.disabled = false; b.textContent = 'Login failed. Try again'; }
  };
}
