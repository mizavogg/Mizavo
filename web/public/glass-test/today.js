"use strict";
(() => {
  // src/lib/dom.ts
  function $(sel) {
    const n = document.querySelector(sel);
    if (!n) throw new Error("Missing element: " + sel);
    return n;
  }

  // src/game/launch.ts
  var BG_TOP = "#1d2021";
  var BG_MID = "#151819";
  var BG_BOT = "#101213";
  var BLEED = 20;
  var LIGHT_SCALE = 0.5;
  var WORD_FONT = '700 100px "DM Sans", system-ui, sans-serif';
  var raf = 0;
  var running = false;
  var visible = true;
  var ready = false;
  var resizeObs = null;
  var viewObs = null;
  var ribs = [];
  var W = 0;
  var H = 0;
  var dpr = 1;
  var lightCut;
  var light;
  var glowCv;
  var edgesCv;
  var cutCv;
  var wordMask;
  var wordRim;
  var wordShadow;
  var word = { size: 0, x: 0, y: 0 };
  var reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function blob(g, w, h, x, y, rx, ry, stops) {
    g.save();
    g.translate(x * w, y * h);
    g.scale(rx * w, ry * h);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, c] of stops) grad.addColorStop(at, c);
    g.fillStyle = grad;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  function paintLight(t) {
    const g = light.getContext("2d"), w = light.width, h = light.height;
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, BG_TOP);
    bg.addColorStop(0.5, BG_MID);
    bg.addColorStop(1, BG_BOT);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const s = (f, p = 0) => Math.sin(t * f + p);
    const c = (f, p = 0) => Math.cos(t * f + p);
    blob(
      g,
      w,
      h,
      0.5 + 0.3 * s(26e-5),
      0.42 + 0.14 * c(34e-5),
      0.26,
      0.55,
      // main copper light
      [[0, "#d68a52"], [0.28, "#b76935"], [0.55, "rgba(147,94,56,.55)"], [1, "rgba(111,82,59,0)"]]
    );
    blob(
      g,
      w,
      h,
      0.24 + 0.2 * c(22e-5, 1),
      0.3 + 0.12 * s(3e-4, 2),
      0.22,
      0.42,
      [[0, "#a56336"], [0.4, "rgba(129,88,57,.6)"], [1, "rgba(92,77,60,0)"]]
    );
    blob(
      g,
      w,
      h,
      0.8 + 0.1 * s(41e-5, 3),
      0.62 + 0.14 * c(27e-5, 1),
      0.17,
      0.34,
      [[0, "rgba(183,105,53,.85)"], [0.5, "rgba(147,94,56,.35)"], [1, "rgba(74,71,62,0)"]]
    );
    blob(
      g,
      w,
      h,
      0.62 + 0.2 * c(19e-5, 2),
      0.2 + 0.1 * s(23e-5),
      0.3,
      0.32,
      // charcoal shadows
      [[0, "rgba(74,71,62,.75)"], [1, "rgba(74,71,62,0)"]]
    );
    blob(
      g,
      w,
      h,
      0.12 + 0.08 * s(21e-5, 1),
      0.75 + 0.08 * c(25e-5),
      0.25,
      0.3,
      [[0, "rgba(56,65,63,.6)"], [1, "rgba(56,65,63,0)"]]
    );
  }
  var STRIPS = 8;
  function paintGlow() {
    const g = glowCv.getContext("2d"), w = glowCv.width, h = glowCv.height;
    const k = light.width / (W + BLEED * 2), lw = light.width;
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    for (const r of ribs) {
      const cx = r.x + r.w / 2;
      for (let i = 0; i < STRIPS; i++) {
        const u = (i + 0.5) / STRIPS * 2 - 1;
        const bend = Math.sin(u * Math.PI / 2);
        const sc = cx - bend * r.w * 0.62 * r.k;
        const sw = Math.max(0.6, r.w / STRIPS * (0.42 + 0.5 * Math.abs(u)));
        let sx = (sc - sw / 2) * k;
        sx = Math.min(Math.max(0, sx), lw - sw * k);
        g.drawImage(light, sx, 0, sw * k, light.height, (r.x + i / STRIPS * r.w) * LIGHT_SCALE, 0, r.w / STRIPS * LIGHT_SCALE + 0.6, h);
      }
    }
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.75;
    for (const r of ribs) {
      const hx = r.x + r.w * 0.24, hw = Math.max(1.2, r.w * 0.12);
      g.drawImage(light, Math.max(0, (hx - 1) * k), 0, Math.max(1, hw * k), light.height, hx * LIGHT_SCALE, 0, hw * LIGHT_SCALE, h);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }
  function paintCut() {
    const g = cutCv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, W, H);
    g.drawImage(lightCut, -BLEED, -BLEED, W + BLEED * 2, H + BLEED * 2);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(wordMask, 0, 0);
    g.globalCompositeOperation = "destination-over";
    g.drawImage(wordShadow, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.drawImage(wordRim, 0, 0);
  }
  function buildWord() {
    const blank = () => {
      const c = document.createElement("canvas");
      c.width = cutCv.width;
      c.height = cutCv.height;
      return c;
    };
    const text = (g, dx = 0, dy = 0) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = WORD_FONT.replace("100px", word.size + "px");
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.fillText("MIZAVO", word.x + dx, word.y + dy);
      g.setTransform(1, 0, 0, 1, 0, 0);
    };
    const minus = (g, dx, dy) => {
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = "#000";
      text(g, dx, dy);
      g.globalCompositeOperation = "source-over";
    };
    wordMask = blank();
    const m = wordMask.getContext("2d");
    m.fillStyle = "#fff";
    text(m);
    const hole = blank(), hg = hole.getContext("2d");
    hg.fillStyle = "#000";
    hg.fillRect(0, 0, hole.width, hole.height);
    hg.globalCompositeOperation = "destination-out";
    text(hg);
    wordRim = blank();
    const r = wordRim.getContext("2d");
    r.fillStyle = "#fff";
    text(r);
    r.globalCompositeOperation = "source-in";
    r.shadowColor = "rgba(5,6,7,.85)";
    r.shadowBlur = Math.max(6, word.size * 0.09) * dpr;
    r.shadowOffsetY = Math.max(1, word.size * 0.03) * dpr;
    r.drawImage(hole, 0, 0);
    r.shadowColor = "transparent";
    r.globalCompositeOperation = "source-over";
    const th = Math.max(1.5, word.size * 0.012);
    const layer = (color, dx, dy, cutDx, cutDy, cut2) => {
      const c = blank(), g = c.getContext("2d");
      g.fillStyle = color;
      text(g, dx, dy);
      minus(g, cutDx, cutDy);
      if (cut2) minus(g, cut2[0], cut2[1]);
      r.drawImage(c, 0, 0);
    };
    layer("rgba(245,239,230,.75)", 0, 0, 0, -th, [-th * 0.4, -th * 0.4]);
    layer("rgba(0,0,0,.55)", 0, 0, 0, th * 1.2);
    layer("rgba(245,239,230,.6)", -0.9, -0.9, 0, 0);
    layer("rgba(245,239,230,.14)", 0.9, 0.9, 0, 0);
    wordShadow = blank();
    const sg = wordShadow.getContext("2d");
    sg.shadowColor = "rgba(0,0,0,.55)";
    sg.shadowBlur = word.size * 0.08 * dpr;
    sg.shadowOffsetY = word.size * 0.025 * dpr;
    sg.fillStyle = "#000";
    text(sg);
    minus(sg, 0, 0);
  }
  function paintLightCut() {
    const g = lightCut.getContext("2d");
    g.clearRect(0, 0, lightCut.width, lightCut.height);
    g.filter = "saturate(1.45) brightness(1.2) contrast(1.1)";
    g.drawImage(light, 0, 0);
    g.filter = "none";
  }
  var lastPaint = -1e9;
  function frame(t) {
    if (t - lastPaint >= 32) {
      lastPaint = t;
      paintLight(t);
      paintLightCut();
      paintGlow();
      paintCut();
    }
    if (running && visible && !reduceMotion.matches) raf = requestAnimationFrame(frame);
  }
  function measure() {
    const box = $("#glass");
    W = box.clientWidth;
    H = box.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const lw = W + BLEED * 2, lh = H + BLEED * 2;
    light.width = Math.round(lw * LIGHT_SCALE);
    light.height = Math.round(lh * LIGHT_SCALE);
    lightCut = lightCut || document.createElement("canvas");
    lightCut.width = light.width;
    lightCut.height = light.height;
    glowCv.width = light.width;
    glowCv.height = light.height;
    cutCv.width = Math.round(W * dpr);
    cutCv.height = Math.round(H * dpr);
    edgesCv.width = Math.round(W * dpr);
    edgesCv.height = Math.round(H * dpr);
    ribs = [];
    let x = 0, seed = 7;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    while (x < lw) {
      const w = Math.round(14 + rand() * 10);
      ribs.push({ x, w, k: 1.15 + rand() * 0.45 });
      x += w;
    }
    const e = edgesCv.getContext("2d");
    e.setTransform(dpr, 0, 0, dpr, 0, 0);
    e.clearRect(0, 0, W, H);
    for (const r of ribs) {
      const rx = r.x - BLEED;
      if (rx + r.w < 0 || rx > W) continue;
      const g = e.createLinearGradient(rx, 0, rx + r.w, 0);
      g.addColorStop(0, "rgba(0,0,0,.34)");
      g.addColorStop(0.08, "rgba(242,232,220,.05)");
      g.addColorStop(0.2, "rgba(242,232,220,.13)");
      g.addColorStop(0.3, "rgba(242,232,220,.02)");
      g.addColorStop(0.55, "rgba(0,0,0,0)");
      g.addColorStop(0.84, "rgba(0,0,0,.14)");
      g.addColorStop(1, "rgba(0,0,0,.42)");
      e.fillStyle = g;
      e.fillRect(rx, 0, r.w, H);
      e.fillStyle = "rgba(0,0,0,.45)";
      e.fillRect(rx + r.w - 0.6, 0, 0.6, H);
    }
    const v = e.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, "rgba(0,0,0,.18)");
    v.addColorStop(0.35, "rgba(0,0,0,0)");
    v.addColorStop(0.75, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,.22)");
    e.fillStyle = v;
    e.fillRect(0, 0, W, H);
    const c = cutCv.getContext("2d");
    c.font = WORD_FONT;
    const wAt100 = c.measureText("MIZAVO").width || 1;
    word.size = Math.round(Math.min(W * 0.76 / wAt100 * 100, H * 0.3 / 0.72, 320));
    word.x = W / 2;
    word.y = H * 0.42 + word.size * 0.36;
    buildWord();
    ready = true;
  }
  function kick() {
    cancelAnimationFrame(raf);
    lastPaint = -1e9;
    if (ready) raf = requestAnimationFrame(frame);
  }
  function startLaunch() {
    const box = $("#glass");
    light = light || document.createElement("canvas");
    glowCv = $("#glass .gGlow");
    edgesCv = $("#glass .gEdges");
    cutCv = $("#glass .gCut");
    running = true;
    const go = () => {
      if (running) {
        measure();
        kick();
      }
    };
    document.fonts.load(WORD_FONT).then(go, go);
    resizeObs?.disconnect();
    resizeObs = new ResizeObserver(() => {
      if (running) {
        measure();
        kick();
      }
    });
    resizeObs.observe(box);
    viewObs?.disconnect();
    viewObs = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    });
    viewObs.observe(box);
  }
  function stopLaunch() {
    running = false;
    cancelAnimationFrame(raf);
    resizeObs?.disconnect();
    viewObs?.disconnect();
    resizeObs = viewObs = null;
  }
  document.addEventListener("visibilitychange", () => {
    visible = !document.hidden;
    if (visible && running) kick();
  });

  // src/lib/ribbed.ts
  var BLEED2 = 20;
  var LIGHT_SCALE2 = 0.5;
  var STRIPS2 = 8;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function ribbedGlass(box, glowCv2, edgesCv2, seed0, paint) {
    const light2 = document.createElement("canvas");
    let ribs2 = [], W2 = 0, H2 = 0, dpr2 = 1, raf2 = 0, visible2 = true;
    function paintLight2(t) {
      const g = light2.getContext("2d"), w = light2.width, h = light2.height;
      g.fillStyle = "#151819";
      g.fillRect(0, 0, w, h);
      const blob2 = (x, y, rx, ry, stops) => {
        g.save();
        g.translate(x * w, y * h);
        g.scale(rx * w, ry * h);
        const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        for (const [at, c] of stops) grad.addColorStop(at, c);
        g.fillStyle = grad;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      };
      paint(blob2, w, h, (f, p = 0) => Math.sin(t * f + p), (f, p = 0) => Math.cos(t * f + p));
    }
    function paintGlow2() {
      const g = glowCv2.getContext("2d"), h = glowCv2.height, k = light2.width / (W2 + BLEED2 * 2), lw = light2.width;
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.clearRect(0, 0, glowCv2.width, h);
      for (const r of ribs2) {
        const cx = r.x + r.w / 2;
        for (let i = 0; i < STRIPS2; i++) {
          const u = (i + 0.5) / STRIPS2 * 2 - 1, bend = Math.sin(u * Math.PI / 2);
          const sc = cx - bend * r.w * 0.62 * r.k, sw = Math.max(0.6, r.w / STRIPS2 * (0.42 + 0.5 * Math.abs(u)));
          let sx = (sc - sw / 2) * k;
          sx = Math.min(Math.max(0, sx), lw - sw * k);
          g.drawImage(light2, sx, 0, sw * k, light2.height, (r.x + i / STRIPS2 * r.w) * LIGHT_SCALE2, 0, r.w / STRIPS2 * LIGHT_SCALE2 + 0.6, h);
        }
      }
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.75;
      for (const r of ribs2) {
        const hx = r.x + r.w * 0.24, hw = Math.max(1.2, r.w * 0.12);
        g.drawImage(light2, Math.max(0, (hx - 1) * k), 0, Math.max(1, hw * k), light2.height, hx * LIGHT_SCALE2, 0, hw * LIGHT_SCALE2, h);
      }
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
    function paintEdges() {
      const e = edgesCv2.getContext("2d");
      e.setTransform(dpr2, 0, 0, dpr2, 0, 0);
      e.clearRect(0, 0, W2, H2);
      for (const r of ribs2) {
        const rx = r.x - BLEED2;
        if (rx + r.w < 0 || rx > W2) continue;
        const g = e.createLinearGradient(rx, 0, rx + r.w, 0);
        g.addColorStop(0, "rgba(0,0,0,.34)");
        g.addColorStop(0.08, "rgba(242,232,220,.05)");
        g.addColorStop(0.2, "rgba(242,232,220,.13)");
        g.addColorStop(0.3, "rgba(242,232,220,.02)");
        g.addColorStop(0.55, "rgba(0,0,0,0)");
        g.addColorStop(0.84, "rgba(0,0,0,.14)");
        g.addColorStop(1, "rgba(0,0,0,.42)");
        e.fillStyle = g;
        e.fillRect(rx, 0, r.w, H2);
        e.fillStyle = "rgba(0,0,0,.45)";
        e.fillRect(rx + r.w - 0.6, 0, 0.6, H2);
      }
    }
    function measure2() {
      W2 = box.clientWidth;
      H2 = box.clientHeight;
      if (!W2 || !H2) return false;
      dpr2 = Math.min(2, window.devicePixelRatio || 1);
      const lw = W2 + BLEED2 * 2, lh = H2 + BLEED2 * 2;
      light2.width = Math.round(lw * LIGHT_SCALE2);
      light2.height = Math.round(lh * LIGHT_SCALE2);
      glowCv2.width = light2.width;
      glowCv2.height = light2.height;
      edgesCv2.width = Math.round(W2 * dpr2);
      edgesCv2.height = Math.round(H2 * dpr2);
      ribs2 = [];
      let x = 0, seed = seed0;
      const rand = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      while (x < lw) {
        const w = Math.round(14 + rand() * 10);
        ribs2.push({ x, w, k: 1.15 + rand() * 0.45 });
        x += w;
      }
      paintEdges();
      return true;
    }
    let lastPaint2 = -1e9;
    function frame2(t) {
      if (t - lastPaint2 >= 32) {
        lastPaint2 = t;
        paintLight2(t);
        paintGlow2();
      }
      if (visible2 && !document.hidden && !reduce.matches) raf2 = requestAnimationFrame(frame2);
    }
    const go = () => {
      cancelAnimationFrame(raf2);
      lastPaint2 = -1e9;
      if (measure2()) raf2 = requestAnimationFrame(frame2);
    };
    new ResizeObserver(go).observe(box);
    new IntersectionObserver(([en]) => {
      visible2 = en.isIntersecting;
      if (visible2) go();
    }).observe(box);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && visible2) go();
    });
  }
  var warmLight = (blob2, _w, _h, s, c) => {
    blob2(0.5 + 0.32 * s(16e-5), 0.55 + 0.2 * c(22e-5), 0.3, 0.6, [[0, "#d68a52"], [0.3, "#b76935"], [0.6, "rgba(147,94,56,.5)"], [1, "rgba(111,82,59,0)"]]);
    blob2(0.2 + 0.12 * c(14e-5, 1), 0.3 + 0.15 * s(2e-4, 2), 0.2, 0.45, [[0, "#7a5a42"], [0.45, "rgba(110,90,70,.5)"], [1, "rgba(92,77,60,0)"]]);
    blob2(0.85 + 0.1 * c(18e-5, 3), 0.25 + 0.12 * s(19e-5, 1), 0.18, 0.4, [[0, "rgba(127,149,173,.45)"], [1, "rgba(127,149,173,0)"]]);
  };

  // .today-entry.ts
  window.Today = { startLaunch, stopLaunch, ribbedGlass, warmLight };
})();
