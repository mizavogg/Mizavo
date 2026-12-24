/* Mizavo — the ribbed glass hero (homepage, logged out). Plain WebGL2, no library.
   Two steps a frame, both on the graphics card:
   1. WALL   the ribbed glass from lib/satin.ts, with openings cut in it in the shape of MIZAVO. The off-white letters
             sit in the openings, whole and flat; the ribs stop at the cut, which has a lit edge and casts a small shadow.
   2. BALLS  five glossy balls floating in front.
   Nothing reacts to the cursor: the ribs and letters stay put and the balls and light drift on a loop.
   If the browser has no fast WebGL2, start3d() returns false or calls onFail and launch.ts draws the flat glass instead. */

import { SATIN, SATIN_WALL, ribWidth } from '../lib/satin';

/* ---------- shaders ---------- */
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uV; uniform float uS, uT;
` + SATIN + `
// the studio the balls reflect: a big warm window, a copper strip and a cool strip, all with soft edges. It never moves.
vec3 env(vec3 d){
  vec3 c=mix(vec3(.010,.012,.013),vec3(.05,.044,.038),smoothstep(-1.,1.,d.y));
  c+=smoothstep(.50,.0,abs(d.x+.38))*smoothstep(.60,.05,abs(d.y-.66))*IVORY*1.9;
  c+=smoothstep(.42,.0,abs(d.x-.76))*smoothstep(-.8,.4,d.y)*HOT*1.0;
  c+=smoothstep(.40,.0,abs(d.x+.92))*BLUE*1.1;
  c+=smoothstep(-.2,-1.,d.y)*COP*.8;
  return c;
}
`;
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a*2.-1.,0.,1.); }`;

const WALL_FS = COMMON + SATIN_WALL + `uniform float uText,uTop,uFade,uWk; uniform sampler2D uSdf; uniform vec4 uWord; out vec4 o;
float letters(vec2 px){                     // distance to the letters' edge in px, negative inside them
  vec2 q=(px-uWord.xy)/uWord.zw+.5, k=clamp(q,vec2(.002),vec2(.998));
  return textureLod(uSdf,vec2(k.x,1.-k.y),0.).r*uWk+length((q-k)*uWord.zw);
}
void main(){
  vec2 px=gl_FragCoord.xy/uS, p=px/uV; vec3 col=satin(px);
  float vg=length((p-.5)*vec2(.9,1.1)); col*=1.-.45*smoothstep(.35,.8,vg);
  col*=mix(.30,1.,smoothstep(uText*.35,uText+.16,p.y));                    // the wall falls into shade behind the text
  float d=letters(px), aa=.75/uS, th=clamp(uWord.w*.016,1.6,4.5);          // th: how thick the glass looks at the cut
  float up=letters(px+vec2(-1.,1.4)*th*.8), down=letters(px+vec2(1.,-1.4)*th*.8);
  col*=1.-.45*smoothstep(th*3.5,0.,d);                                     // the glass darkens a little toward the cut
  float rim=smoothstep(th*.62+aa,th*.62-aa,d);                             // the polished edge: bright below and right, dim above
  col=mix(col,mix(vec3(.10,.045,.018),vec3(.95,.62,.34),smoothstep(-th*1.6,th*1.6,down-up)),rim*.8);
  float rel=(px.y-uWord.y)/uWord.w;
  vec3 face=mix(vec3(.80,.60,.41),vec3(.95,.84,.68),smoothstep(-.38,.38,rel));
  face*=1.-.62*smoothstep(-th*1.5,th*.8,up);                               // the glass's shadow along the top and left of each letter
  col=mix(col,face,smoothstep(aa,-aa,d));
  float m=px.y-uTop; vec3 plain=vec3(.0060,.0075,.0080);                    // m: px above the bottom of the menu; plain: the page's dark
  if(uFade>.5) col=mix(col,plain,smoothstep(-89.,0.,m));                   // the ribs melt away before they reach the menu
  else {                                                                   // or the glass starts below it, with a lit top edge
    col*=1.-.45*smoothstep(-13.,0.,m);
    col=mix(col,vec3(.62,.40,.24),(1.-smoothstep(.6,.6+aa*2.,abs(m+.8)))*.8);
    col=mix(col,plain,smoothstep(-aa,aa,m));
  }
  o=vec4(sqrt(col)+(hash(gl_FragCoord.xy)-.5)/200.,1.);
}`;
const BALL_VS = `#version 300 es
in vec2 a; in vec4 b; uniform vec2 uV; out vec2 q; out float K;
void main(){ q=a*2.-1.; q*=1.5; K=b.w; vec2 p=b.xy+q*b.z; gl_Position=vec4(p/uV*2.-1.,0.,1.); }`;
const BALL_FS = COMMON + `in vec2 q; in float K; out vec4 o;
void main(){
  float r=length(q), px=fwidth(r);
  float sh=smoothstep(1.17,.50,length(q+vec2(-.10,.30)))*.55;
  float a=smoothstep(1.,1.-px*1.5,r);
  vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
  vec3 base=K<.5?vec3(.21,.31,.43):vec3(.56,.185,.05);
  vec3 L=normalize(vec3(-.45,.75,.62));
  float df=max(dot(n,L)*.72+.28,0.); df*=df;
  float f=.045+.8*pow(1.-n.z,4.);
  vec3 c=base*(df*1.75+.05)+env(reflect(vec3(0.,0.,-1.),n))*f*1.5;
  c+=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),26.)*IVORY*.5;
  c+=HOT*.16*smoothstep(.2,1.,-n.y)*(1.-n.z);
  float al=a; o=vec4(sqrt(c)*al, al+sh*(1.-al));
}`;

/* ---------- the letters ---------- */
type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Prog { p: WebGLProgram; u: Uniforms }
interface Ball { x: number; y: number; r: number; c: number; cx: number; cy: number; i: number }

const still = matchMedia('(prefers-reduced-motion: reduce)');
const map = { w: 0, h: 0 }, PAD = 40;    // PAD: empty border around the letters in the map
const PHI = 0.618;
/** Test build only: ?menu=fade fades the ribs out behind the menu instead of starting the glass below it. */
const FADE = new URLSearchParams(location.search).get('menu') === 'fade';

/** The letters as a distance map: for every point, how far it is from the letters' edge. Drawn once. */
function wordMap(): Float32Array {
  const N = 1200, font = '700 100px "DM Sans", system-ui, sans-serif';
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = font;
  const gap = 1, letters = [...'MIZAVO'], widths = letters.map(l => g.measureText(l).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * 5, k = (N - PAD * 2) / total, H = Math.round(72 * k + PAD * 2);
  c.width = N; c.height = H; g.font = font.replace('100', (100 * k).toFixed(1)); g.fillStyle = '#fff';
  let pen = PAD; letters.forEach((l, i) => { g.fillText(l, pen, H - PAD); pen += (widths[i] + gap) * k; });
  const px = g.getImageData(0, 0, N, H).data, INF = 1e12, out = new Float64Array(N * H), inn = new Float64Array(N * H);
  for (let i = 0; i < N * H; i++) {
    const a = px[i * 4 + 3] / 255;
    out[i] = a === 1 ? 0 : a === 0 ? INF : Math.max(0, 0.5 - a) ** 2;
    inn[i] = a === 1 ? INF : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  // exact distances, one row or column at a time (Felzenszwalb and Huttenlocher's method)
  const n = Math.max(N, H), f = new Float64Array(n), z = new Float64Array(n + 1), v = new Uint16Array(n);
  const pass = (A: Float64Array, o: number, st: number, len: number): void => {
    v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = A[o];
    for (let q = 1, k2 = 0, s = 0; q < len; q++) {
      f[q] = A[o + q * st];
      do { const r = v[k2]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k2] && --k2 > -1);
      k2++; v[k2] = q; z[k2] = s; z[k2 + 1] = INF;
    }
    for (let q = 0, k2 = 0; q < len; q++) { while (z[k2 + 1] < q) k2++; A[o + q * st] = f[v[k2]] + (q - v[k2]) ** 2; }
  };
  for (const A of [out, inn]) { for (let x = 0; x < N; x++) pass(A, x, N, H); for (let y = 0; y < H; y++) pass(A, y * N, 1, N); }
  let d = new Float32Array(N * H);
  for (let i = 0; i < N * H; i++) d[i] = Math.max(-64, Math.min(64, Math.sqrt(out[i]) - Math.sqrt(inn[i]) + 0.4));
  // smooth the map a touch, so the edges stay clean when it is scaled up
  for (let r = 0; r < 2; r++) {
    const e = d.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++)
      e[i] = (d[i] * 4 + (d[i - 1] + d[i + 1] + d[i - N] + d[i + N]) * 2 + d[i - N - 1] + d[i - N + 1] + d[i + N - 1] + d[i + N + 1]) / 16;
    d = e;
  }
  map.w = N; map.h = H;
  return d;
}

/* ---------- the hero itself (made once, then started and stopped) ---------- */
let gl: WebGL2RenderingContext | null = null, cv: HTMLCanvasElement, box: HTMLElement, bar: HTMLElement, mast: HTMLElement;
let progs: Record<'wall' | 'ball', Prog>, inst: WebGLBuffer;
let V = { w: 0, h: 0 }, dpr = 1, quality = 1;
let running = false, visible = true, ready = false, building = false, raf = 0, last = 0, lastDraw = 0, light = 0, slow = 0;
let fail: () => void = () => {};
let word = { x: 0, y: 0, w: 0, h: 0, s: 1 }, textTop = 0.4, menuEnd = 0, balls: Ball[] = [];

/** Compile the shaders without freezing the page where the browser allows it. */
async function build(): Promise<boolean> {
  const g = gl!, par = g.getExtension('KHR_parallel_shader_compile');
  const made = Object.entries({ wall: [VS, WALL_FS], ball: [BALL_VS, BALL_FS] }).map(([name, pair]) => {
    const p = g.createProgram()!;
    pair.forEach((s, i) => { const h = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER)!; g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); });
    g.bindAttribLocation(p, 0, 'a'); g.bindAttribLocation(p, 1, 'b'); g.linkProgram(p);
    return [name, p] as const;
  });
  if (par) while (!g.isContextLost() && made.some(([, p]) => !g.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 16));
  const out: Record<string, Prog> = {};
  for (const [name, p] of made) {
    if (!g.getProgramParameter(p, g.LINK_STATUS)) return false;
    const u: Uniforms = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i)!; u[a.name] = g.getUniformLocation(p, a.name); }
    out[name] = { p, u };
  }
  progs = out as typeof progs;
  g.bindVertexArray(g.createVertexArray());
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  inst = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, inst);
  g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(1, 1);
  const d = wordMap();
  g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, g.createTexture());
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  g.texImage2D(g.TEXTURE_2D, 0, g.R16F, map.w, map.h, 0, g.RED, g.FLOAT, d);
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  return true;
}

function resize(): void {
  dpr = Math.max(1.5, Math.min(V.w < 900 ? 3 : 2, devicePixelRatio || 1)) * quality;
  const w = Math.round(V.w * dpr), h = Math.round(V.h * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}

/** The letters run from margin to margin, with their middle on the golden section of the hero (38.2% down). */
function layout(): void {
  V = { w: box.clientWidth, h: box.clientHeight }; if (!V.w || !V.h || !ready) return;
  const top = mast.getBoundingClientRect().bottom - box.getBoundingClientRect().top, bottom = bar.offsetTop, room = bottom - top;
  const margin = V.w < 700 ? 13 : bar.offsetLeft, inkW = map.w - PAD * 2, inkH = map.h - PAD * 2;
  const s = Math.min((V.w - margin * 2) / inkW, room * PHI / inkH, 1597 / inkW), half = inkH * s / 2, air = (room - half * 2) * 0.382;
  word = { s, w: map.w * s, h: map.h * s, x: V.w / 2, y: Math.max(top + air + half, Math.min(bottom - air - half, V.h * (1 - PHI))) };
  textTop = 1 - bottom / V.h; menuEnd = V.h - top;
  // five balls, each a golden step smaller than the last size up
  const big = 9 + Math.min(V.w, 1440) * 0.018, size = [1, 0.618, 0.786, 0.618, 1];
  balls = size.map((k, i) => ({ i, c: i % 2, x: 0, y: 0, r: big * k, cx: V.w * (0.1 + 0.8 * i / 4), cy: word.y + [-0.62, 0.62, -0.5, 0.5, -0.55][i] * inkH * s }));
  resize(); wake();
}

/* ---------- drawing ---------- */
function use(p: Prog): Uniforms {
  const g = gl!, u = p.u; g.useProgram(p.p);
  g.uniform2f(u.uV ?? null, V.w, V.h); g.uniform1f(u.uS ?? null, dpr); g.uniform1f(u.uT ?? null, light);
  return u;
}
function draw(): void {
  const g = gl!; g.viewport(0, 0, cv.width, cv.height);
  const u = use(progs.wall);
  g.uniform1f(u.uRib ?? null, ribWidth(V.w)); g.uniform1f(u.uText ?? null, textTop); g.uniform1f(u.uTop ?? null, menuEnd); g.uniform1f(u.uFade ?? null, FADE ? 1 : 0);
  g.uniform4f(u.uWord ?? null, word.x, V.h - word.y, word.w, word.h); g.uniform1f(u.uWk ?? null, word.s); g.uniform1i(u.uSdf ?? null, 0);
  g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  const a = new Float32Array(balls.length * 4);
  balls.forEach((b, i) => {
    b.x = b.cx + Math.sin(light * 0.22 + b.i * 1.7) * V.w * 0.055; b.y = b.cy + Math.cos(light * 0.29 + b.i * 2.3) * word.h * 0.13;
    a.set([b.x, V.h - b.y, b.r, b.c], i * 4);
  });
  g.bindBuffer(g.ARRAY_BUFFER, inst); g.bufferData(g.ARRAY_BUFFER, a, g.DYNAMIC_DRAW);
  use(progs.ball); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, balls.length);
}

/* ---------- the loop: 30 frames a second (kinder to OBS), only while on screen ---------- */
function frame(now: number): void {
  raf = 0; if (!running || !visible || document.hidden || !ready) return;
  if (now - lastDraw >= 31) {
    const gap = last ? now - last : 16; last = now; lastDraw = now;
    // struggling (under about 24 frames a second for a while): draw a little less sharp, and if that isn't enough use the flat glass
    slow = gap > 42 && gap < 1000 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40) { slow = 0; if (quality > 0.7) { quality -= 0.15; resize(); } else { fail(); return; } }
    if (!still.matches) light += Math.min(0.05, gap / 1000);
    draw(); cv.style.opacity = '1';
  }
  if (!still.matches) raf = requestAnimationFrame(frame);
}
function wake(): void { if (!raf && running && ready) { last = 0; lastDraw = -1e9; raf = requestAnimationFrame(frame); } }

/** Start the hero. Returns false straight away if this browser can't draw it. */
export function start3d(host: HTMLElement, onFail: () => void): boolean {
  if (!gl) {
    box = host; bar = host.querySelector('.glassBar')!; mast = document.querySelector('.mast')!;
    cv = document.createElement('canvas'); cv.className = 'g3d'; cv.setAttribute('aria-hidden', 'true');
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    box.prepend(cv);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (running) fail(); });
    document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake);
    const ro = new ResizeObserver(() => { if (running) layout(); }); for (const n of [box, bar, mast]) ro.observe(n);
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; wake(); }).observe(box);
  }
  if (gl.isContextLost()) return false;
  fail = onFail; running = true;
  document.documentElement.classList.add('hero3d');
  if (ready) layout();
  else if (!building) {
    building = true;
    document.fonts.load('700 100px "DM Sans"').catch(() => []).then(build).then(ok => {
      building = false; ready = ok; if (!running) return;
      if (ok) layout(); else fail();
    }, () => { building = false; if (running) fail(); });
  }
  return true;
}

export function stop3d(): void {
  running = false; cancelAnimationFrame(raf); raf = 0;
  document.documentElement.classList.remove('hero3d');
}
