/* Mizavo — sizes the whole site to the monitor (build 108, Dec 30, 2026).
   The site is designed for a laptop-size screen. On a big monitor it used to stay the same number of pixels, so it
   looked small and "zoomed out". This works out one number, --u: 1 on laptops and phones, about 1.1 on a 1080p
   monitor, 1.5 on 1440p, 2.4 on 4K at 100%. Every px size in the CSS is turned into rem at build time (vite.config.ts)
   and rem follows --u, so text, buttons and spacing all grow together. Canvas code reads it through lib/scale.ts.
   It follows the MONITOR, not the window, so the browser's own zoom (Ctrl/Cmd and + or -) still works on top.
   Copied into the <head> of every page (not admin or the OBS warm-up panel), so nothing changes size after loading. */
(function () {
  var html = document.documentElement;
  var BASE_W = 1600, BASE_H = 900;   // a screen this size or smaller keeps the original sizes
  var MIN_W = 1100, MIN_H = 840;     // never grow so much that the window has less room than this (at the original size)
  var BARS = 120;                    // about how tall the browser's own tabs and address bar are

  /** How much the visitor has zoomed, where the browser hides it inside screen.width. Chrome, Edge, Opera and Safari
      report the monitor's real size at any zoom. Firefox divides it by the zoom, which would cancel the zoom out, so
      there we remember the pixel ratio from the first visit on this monitor and measure changes from that. */
  function firefoxZoom() {
    if (!('mozInnerScreenX' in window)) return 1;
    var now = window.devicePixelRatio || 1;
    try {
      var key = 'mz_dpr_' + Math.round(screen.width * now / 20), was = +localStorage.getItem(key);
      if (!(was > 0)) { localStorage.setItem(key, String(now)); return 1; }
      return now / was;
    } catch (e) { return 1; }
  }
  function size() {
    var z = firefoxZoom();
    // the whole window, bars included: unlike the page's inside size, this doesn't change when the visitor zooms
    var w = (window.outerWidth || screen.width) * z, h = (window.outerHeight || screen.height) * z - BARS;
    var u = Math.min(screen.width * z / BASE_W, screen.height * z / BASE_H, w / MIN_W, h / MIN_H, innerWidth / 900);
    u = Math.round(Math.max(1, Math.min(3, u || 1)) * 100) / 100;
    // short windows get the tighter round layout (game.css), judged at the original size
    html.classList.toggle('short', innerWidth > 600 && innerHeight / u <= 820);
    if (window.mzU === u) return;
    window.mzU = u;
    html.style.setProperty('--u', u);
  }
  /* Light mode (build 116, lib/light.ts): a computer that struggled recently starts with the plainer, faster look,
     before anything draws. Saved as "until|how many times". ?light and ?light=off in the address force it on or off for this tab, for testing. */
  try {
    var ask = /[?&]light(=off)?(?:&|$)/.exec(location.search);
    if (ask) sessionStorage.setItem('mz_light_test', ask[1] ? 'off' : 'on');
    var test = sessionStorage.getItem('mz_light_test'), left = (parseFloat(localStorage.getItem('mz_light')) || 0) - Date.now();
    if (test ? test === 'on' : left > 0 && left < 8 * 864e5) html.classList.add('light');
  } catch (e) {}
  size();
  addEventListener('resize', size);   // added first, so the page's own resize code already sees the new size
})();
