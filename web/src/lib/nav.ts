/* Mizavo — the navigation bar shared by every public page.
   Fills <nav class="siteNav" data-page="..."> with: Play · Daily challenge · Leaderboards · Guide (· My page).
   "My page" appears when logged in and we know the channel's login (saved by the game/solo pages).
   Log in, Get the app and Support go in a small box right after the nav (.navActs). On phones the page links
   the links, Get the app and Support move into a full-screen menu behind one Menu button (Dec 24, 2026), so the
   header is a single line. */
import { el, store } from './dom';
import { channelUrl } from './site';
import { trackView } from './track';
import { initApp } from './app';
import { canOfferApp, initInstall, openInstall } from './install';

/** Mizavo's Ko-fi page. Empty = every support link stays hidden. Paste the full link here to turn them on. */
export const SUPPORT_URL = 'https://ko-fi.com/mizavo';

const LINKS: [key: string, text: string, href: string][] = [
  ['play', 'Play', '/'],
  ['solo', 'Daily challenge', '/solo'],
  ['boards', 'Leaderboards', '/today'],
  ['guide', 'Guide', '/guide'],
];

/** Remember the logged-in channel's Twitch login so every page can link to "My page". */
export function rememberLogin(login: string | null): void {
  if (login) store.set('mz_login', login); else store.remove('mz_login');
  render();
}

/** Phones: the Menu button and the sheet it opens. Built once; the sheet's links are copied from the bar on every render. */
let menuBtn: HTMLButtonElement | null = null, sheet: HTMLDialogElement | null = null;
function renderMenu(nav: HTMLElement, acts: HTMLElement): void {
  if (!menuBtn || !sheet) {
    menuBtn = el('button', 'menuBtn') as HTMLButtonElement; menuBtn.type = 'button';
    menuBtn.setAttribute('aria-label', 'Menu'); menuBtn.setAttribute('aria-haspopup', 'dialog');
    menuBtn.append(el('i'), el('i'));
    const d = sheet = el('dialog', 'menuSheet') as HTMLDialogElement; d.setAttribute('aria-label', 'Menu');
    menuBtn.onclick = () => d.showModal();
    // any link or button closes the sheet, and so does a tap on the empty part
    d.addEventListener('click', () => d.close());
    matchMedia('(min-width:821px)').addEventListener('change', (e) => { if (e.matches) d.close(); });
    document.body.append(d);
  }
  if (!menuBtn.isConnected) acts.after(menuBtn);
  const top = el('div', 'menuTop'), close = el('button', 'menuBtn open') as HTMLButtonElement;
  close.type = 'button'; close.setAttribute('aria-label', 'Close menu'); close.append(el('i'), el('i'));
  top.append(el('span', 'logo', 'Mizavo'), close);
  const links = el('nav', 'menuLinks'), foot = el('div', 'menuFoot'); links.setAttribute('aria-label', 'Mizavo');
  for (const a of nav.querySelectorAll('a')) links.append(a.cloneNode(true));
  if (canOfferApp()) { const b = el('button', 'btn ghost', 'Get the app') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { openInstall(); }; foot.append(b); }
  const tip = acts.querySelector('a.support'); if (tip) foot.append(tip.cloneNode(true));
  sheet.replaceChildren(top, links, foot);
}

function render(): void {
  const nav = document.querySelector<HTMLElement>('nav.siteNav');
  if (!nav) return;
  const page = nav.dataset.page || '';
  const here = new URLSearchParams(location.search).get('c');
  nav.replaceChildren();
  // the action buttons' box sits right after the nav, so on phones it can stay on the logo's row
  let acts = nav.parentElement?.querySelector<HTMLElement>(':scope > .navActs') ?? null;
  if (!acts) { acts = el('div', 'navActs'); nav.after(acts); }
  acts.replaceChildren();
  const add = (key: string, text: string, href: string) => {
    const a = el('a', key === page ? 'on' : null, text); a.href = href;
    if (key === page) a.setAttribute('aria-current', 'page');
    nav.append(a);
  };
  for (const [k, t, h] of LINKS) add(k, t, h);
  const login = store.get('mz_login');
  if (login && loggedIn) add(page === 'channel' && here === login ? 'channel' : 'mine', 'My page', channelUrl(login));
  // admins only: a shortcut to the admin page (the admin page still checks admin rights on the server)
  if (loggedIn && store.get('mz_admin') === '1') add('admin', 'Admin', '/admin');
  // logged out: a login button right in the bar, so it's never hidden under a webcam overlay
  // (not on the family login page, which has its own username + password form)
  if (known && !loggedIn && page !== 'family') {
    const b = el('button', 'navLogin'); b.type = 'button';
    b.innerHTML = TWITCH_ICON; b.append('Log in');
    b.title = 'Log in with Twitch';
    b.onclick = async () => { try { await loginWithTwitch(); } catch { b.textContent = 'Login failed. Try again'; } };
    // the homepage has its own big "Log in with Twitch" button, so phones hide this one there (build 79)
    if (page === 'play') b.classList.add('homeDup');
    acts.append(b);
  }
  // phones (not already in the app): one tap to put Mizavo on the home screen
  if (canOfferApp()) {
    const b = el('button', 'navApp', 'Get the app'); b.type = 'button'; b.onclick = () => { openInstall(); };
    // the game page's header is busy once logged in (status pill, score, log out), so it stays with the links there
    (loggedIn && page === 'play' ? nav : acts).append(b);
  }
  if (SUPPORT_URL) {
    const a = el('a', 'support'); a.innerHTML = HEART_ICON; a.append('Support'); a.href = SUPPORT_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.title = 'Help cover the servers (optional tip on Ko-fi)';
    acts.append(a);
  }
  renderMenu(nav, acts);
}

/** Footer links and the guide section: shown only once SUPPORT_URL is set. */
function wireSupport(): void {
  document.querySelectorAll<HTMLAnchorElement>('a.supportLink').forEach((a) => { if (SUPPORT_URL) a.href = SUPPORT_URL; });
  document.querySelectorAll<HTMLElement>('.supportWrap, #support').forEach((n) => n.classList.toggle('hidden', !SUPPORT_URL));
}

/** Line heart for Support (was a ♥ character; audit item 11). */
const HEART_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>';
const TWITCH_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3v15h5v3l3-3h4l5-5V3z"/><line x1="11" y1="8" x2="11" y2="12"/><line x1="16" y1="8" x2="16" y2="12"/></svg>';

let loggedIn = false, known = false;   // known: the login check has finished (avoids the button flashing)
/** Secret door to the family login page (Nov 13): tap "mizavo" in the footer twice quickly.
    One tap still does what it always did (the link goes home), after a short wait to see if a second tap comes.
    Navigation goes through a hidden link, so the page transition still plays. */
function wireFamilyDoor(): void {
  const word = document.querySelector<HTMLElement>('footer.foot > a:first-child, footer.foot > span:first-child');
  if (!word) return;
  word.classList.add('famDoor');
  const go = (href: string) => {
    const a = document.createElement('a'); a.href = href; a.hidden = true;
    document.body.append(a); a.click(); a.remove();
  };
  let taps = 0, timer = 0;
  word.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // new tab etc.: leave it alone
    e.preventDefault();
    e.stopPropagation();   // this click isn't a page change yet
    clearTimeout(timer);
    if (++taps >= 2) { taps = 0; go('/family'); return; }
    timer = window.setTimeout(() => {
      taps = 0;
      const home = word.getAttribute('href');
      if (home) go(home);   // one tap: the normal link (a plain-text "mizavo" does nothing)
    }, 350);
  });
}

/** Build 86: the login code (Supabase, about 60 KB) only loads when it's needed. A visitor who has never logged in on
    this device has no saved login, so the nav knows straight away that they're logged out, and pages like the Guide
    and Privacy never download it. It loads when there's a saved login to check, when Twitch has just sent someone
    back here (?code=), or when Log in is pressed. Pages that use the database (Play, Daily, boards) load it anyway. */
const db = () => import('./supabase');
const loginWithTwitch = async (): Promise<void> => (await db()).loginWithTwitch();
/** Log in with Twitch from a page's own button (build 93); `path` is where Twitch sends them back to. */
export const startTwitchLogin = async (path?: string): Promise<void> => (await db()).loginWithTwitch(path);
const hasSavedLogin = (): boolean => {
  try { return !!localStorage.getItem('sb-puhnuwstlujkvevsromj-auth-token') || /[?&]code=/.test(location.search); }
  catch { return true; }   // storage blocked: ask Supabase
};

export function initNav(): void {
  initApp(); initInstall(); window.addEventListener('mz-install', render);
  render(); wireSupport(); wireFamilyDoor(); trackView();
  if (!hasSavedLogin()) {
    loggedIn = false; known = true; store.remove('mz_login'); store.remove('mz_admin'); render();
    // pages that already loaded it (Play, Daily, Family login) still listen, so logging in there updates the bar
    if (!(globalThis as { mzDb?: boolean }).mzDb) return;
  }
  db().then(({ supabase }) => watchLogin(supabase), () => { known = true; render(); });
}

function watchLogin(supabase: Awaited<ReturnType<typeof db>>['supabase']): void {
  supabase.auth.getSession().then(({ data }) => {
    loggedIn = !!data.session; known = true;
    if (!loggedIn) { store.remove('mz_login'); store.remove('mz_admin'); }
    render(); if (loggedIn) checkAdmin();
  });
  supabase.auth.onAuthStateChange((_e, s) => {
    const was = loggedIn; loggedIn = !!s;
    if (!loggedIn) store.remove('mz_admin');
    if (was !== loggedIn) { render(); if (loggedIn) checkAdmin(); }
  });
}

/** Ask the server whether this account is an admin; remember it so the Admin link shows right away next time. */
async function checkAdmin(): Promise<void> {
  const { supabase } = await db();
  const { data, error } = await supabase.rpc('my_access');
  if (error) return;
  const admin = !!(data as { is_admin?: boolean } | null)?.is_admin;
  if (admin !== (store.get('mz_admin') === '1')) {
    if (admin) store.set('mz_admin', '1'); else store.remove('mz_admin');
    render();
  }
}
