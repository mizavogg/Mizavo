/* Mizavo 3D glass mockup. Plain WebGL2, no libraries.
   Each frame has three steps:
   1. ROOM   the ribbed wall with copper light behind it, soft shadows, and the balls -> a texture
   2. BLUR   a quarter-size blurred copy of the room, used by frosted glass
   3. GLASS  every element with class "g" becomes a solid block of glass in the same place on screen. A ray per pixel
             finds the front of the block, bends by how steep the glass is there, and picks up the room behind it.
             Every part of that is a smooth curve, and steep glass always looks at the blurred room, so nothing shimmers.
   The page's own text is tilted with CSS using the same camera, so it stays printed on the glass. */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const CAM = 1500, WALL = -150;           // camera distance and how far the wall sits behind the page, in px

/* ---------- shaders ---------- */
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uV; uniform float uS, uT;
const float CAM=${CAM}., WALL=${WALL}.;
vec3 lin(vec3 c){return c*c;}
const vec3 COP=vec3(.62,.215,.065), HOT=vec3(1.,.42,.14), IVORY=vec3(.95,.84,.70), BLUE=vec3(.20,.31,.44);
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
// the studio the glass reflects: a big warm window, a copper strip and a cool strip, all with soft edges. It never moves.
vec3 env(vec3 d){
  vec3 c=mix(vec3(.010,.012,.013),vec3(.05,.044,.038),smoothstep(-1.,1.,d.y));
  c+=smoothstep(.50,.0,abs(d.x+.38))*smoothstep(.60,.05,abs(d.y-.66))*IVORY*1.9;
  c+=smoothstep(.42,.0,abs(d.x-.76))*smoothstep(-.8,.4,d.y)*HOT*1.0;
  c+=smoothstep(.40,.0,abs(d.x+.92))*BLUE*1.1;
  c+=smoothstep(-.2,-1.,d.y)*COP*.8;
  return c;
}
`;
const SHAPE = `
uniform vec3 uC,uB; uniform mat3 uR; uniform float uRad,uE,uWord; uniform sampler2D uSdf; uniform vec3 uWs;
float flat2(vec2 p){
  if(uWord>.5){ vec2 q=p/uWs.xy+.5; vec2 k=clamp(q,vec2(.002),vec2(.998)); return texture(uSdf,vec2(k.x,1.-k.y)).r*uWs.z+length((q-k)*uWs.xy); }
  vec2 q=abs(p)-uB.xy+uRad; return min(max(q.x,q.y),0.)+length(max(q,0.))-uRad;
}
`;
const VS = `#version 300 es
in vec2 a; uniform vec4 uBox; void main(){ gl_Position=vec4(mix(uBox.xy,uBox.zw,a),0.,1.); }`;

const WALL_FS = COMMON + `uniform float uCalm; out vec4 o;
vec3 blob(vec2 p,vec2 c,vec2 r,vec3 col){ float d=length((p-c)/r); d=max(0.,1.-d); return col*d*d*(3.-2.*d); }
vec3 light(vec2 p){                         // the lamps behind the ribbed wall; p is 0..1 across the screen
  float t=uT; vec3 c=mix(vec3(.0055,.0068,.0072),vec3(.014,.017,.018),p.y);
  c+=blob(p,vec2(.52+.30*sin(t*.23),.60+.13*cos(t*.31)),vec2(.23,.60),HOT*.80);
  c+=blob(p,vec2(.20+.14*cos(t*.19+1.),.72+.1*sin(t*.27+2.)),vec2(.20,.46),COP*.62);
  c+=blob(p,vec2(.86+.08*sin(t*.35+3.),.34+.12*cos(t*.24+1.)),vec2(.16,.40),COP*.62);
  c+=blob(p,vec2(.08+.06*sin(t*.2),.16),vec2(.26,.42),BLUE*.22);
  return c;
}
void main(){
  vec2 px=gl_FragCoord.xy/uS;
  float w=clamp(uV.x/28.,14.,26.), u=fract(px.x/w)*2.-1.;
  vec3 n=vec3(u*.86,0.,sqrt(1.-u*u*.74)), col;            // each rib is a rod: it flips and magnifies the lamps behind it
  for(int i=0;i<3;i++){ vec3 r=refract(vec3(0.,0.,-1.),n,1./(1.45+.03*float(i))); col[i]=light((px+r.xy/max(-r.z,.2)*w*8.8)/uV)[i]; }
  vec3 here=light(px/uV);
  col=mix(col,here,.35);
  col*=.30+.80*(1.-u*u);                                  // rounded shading: full in the middle, falling off softly to each side
  col+=exp(-pow((u+.42)/.30,2.))*(here*.40+.0022);        // one soft highlight down the left of every rod
  col*=1.-.70*smoothstep(.62,1.,abs(u));
  float vg=length((px/uV-.5)*vec2(.9,1.1)); col*=1.-.55*smoothstep(.35,.8,vg);
  col*=mix(.62,1.,smoothstep(400.,1000.,uV.x));
  col*=1.-.72*uCalm;         // during a round the wall steps back
  o=vec4(sqrt(col)+(hash(gl_FragCoord.xy)-.5)/200.,1.);
}`;
const SHADOW_FS = COMMON + SHAPE + `uniform float uK,uCa; out vec4 o;
void main(){                                // what the block does to the wall behind it: a soft shadow with light focused inside its lower edge
  vec2 p=gl_FragCoord.xy/uS-uV*.5-uC.xy; float s=uB.z+26.;
  float d=flat2(p+vec2(-14.,34.)), sh=smoothstep(s,-s*.8,d);
  float ca=exp(-pow((d+s*.42)/(s*.20),2.))*smoothstep(uB.y*.5,-uB.y,p.y);
  o=vec4(sqrt(HOT)*ca*uCa*uK, sh*.72*uK);
}`;
const BALL_VS = `#version 300 es
in vec2 a; in vec4 b; in vec2 k; uniform vec2 uV; out vec2 q; out vec2 K; out vec2 P;
void main(){ q=a*2.-1.; q*=1.5; K=k; P=b.xy/uV; vec2 p=b.xy+q*b.z; gl_Position=vec4(p/uV*2.-1.,0.,1.); }`;
const BALL_FS = COMMON + `in vec2 q,K,P; out vec4 o;
void main(){
  float r=length(q), px=fwidth(r);
  float sh=smoothstep(1.17,.50,length(q+vec2(-.10,.30)))*.55*K.y;
  float a=smoothstep(1.,1.-px*1.5,r);
  vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
  vec3 base=K.x<.5?vec3(.21,.31,.43):vec3(.56,.185,.05);
  vec3 L=normalize(vec3(-.45,.75,.62));
  float df=max(dot(n,L)*.72+.28,0.); df*=df;
  float f=.045+.8*pow(1.-n.z,4.);
  vec3 c=base*(df*1.75+.05)+env(reflect(vec3(0.,0.,-1.),n))*f*1.5;
  c+=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),26.)*IVORY*.5;
  c+=HOT*.16*smoothstep(.2,1.,-n.y)*(1.-n.z);
  float al=a*K.y; o=vec4(sqrt(c)*al, al+sh*(1.-al));
}`;
const BLUR_FS = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uD; uniform vec2 uN; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy/uN; vec3 c=vec3(0.); float s=0.;
  for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/15.); c+=texture(uA,p+uD*float(i)).rgb*w; s+=w; } o=vec4(c/s,1.); }`;
const COPY_FS = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uN; out vec4 o; void main(){ o=vec4(texture(uA,gl_FragCoord.xy/uN).rgb,1.); }`;

const GLASS_FS = COMMON + SHAPE + `
uniform sampler2D uA,uBl; uniform float uFrost,uDim,uGlow,uFade,uShine; uniform vec3 uGlowC; uniform vec4 uTint; out vec4 o;
float map(vec3 p){
  float d2=flat2(p.xy), h=uB.z;
  vec2 w=vec2(d2,abs(p.z)-h)+uE;
  return min(max(w.x,w.y),0.)+length(max(w,0.))-uE;
}
vec3 nor(vec3 p,float e){ vec2 k=vec2(1.,-1.);
  return normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e)); }
void main(){
  vec2 s=gl_FragCoord.xy/uS-uV*.5;
  vec3 ro=(vec3(0.,0.,CAM)-uC)*uR, wd=normalize(vec3(s,-CAM)), rd=wd*uR;   // v*M = transpose(M)*v: into the block's own space
  vec3 m=1./rd, a=-ro*m, b=abs(m)*(uB+vec3(2.)); float t0=max(max((a-b).x,(a-b).y),(a-b).z), t1=min(min((a+b).x,(a+b).y),(a+b).z);
  if(t0>t1) discard;
  float t=t0,d=0.,best=1e5,bt=t0;
  for(int i=0;i<56;i++){ d=map(ro+rd*t); if(d<best){best=d;bt=t;} if(d<.04||t>t1) break; t+=d*.95; }
  float cov=1.-smoothstep(.04,.04+1.5/uS,best); if(cov<=0.) discard;       // soft outline, one and a half pixels wide
  vec3 p=ro+rd*bt, n=nor(p,uWord>.5?max(uWs.z*2.2,.8):.8);
  float steep=1.-clamp(n.z,0.,1.), curve=smoothstep(.0,.55,steep), F=min(.04+.96*pow(1.-max(-dot(rd,n),0.),5.),.55);
  vec3 col; float L=uB.z*2.+34.*uE/15., fr=max(uFrost,curve);
  for(int i=0;i<3;i++){
    vec3 D=uR*refract(rd,n,1./(1.46+.018*float(i)));
    vec2 uv=(s+(D.xy/max(-D.z,.25)-wd.xy/-wd.z)*L)/uV+.5; uv=1.-abs(1.-abs(uv));      // mirror at the screen edge
    float ch=mix(texture(uA,uv)[i],texture(uBl,uv)[i],fr); col[i]=ch*ch;
  }
  float dz=max(-flat2(p.xy),0.), len=uB.z*2.*smoothstep(0.,uE*1.2,dz);
  col*=exp(-len*uTint.w*(1.-uTint.rgb));                                     // thicker glass is deeper in colour
  col+=pow(uTint.rgb,vec3(1.25))*uTint.w*uTint.w*175.*(.62+.38*p.y/uB.y)*smoothstep(0.,uE,dz);
  col*=1.-uDim*smoothstep(0.,uE*1.6+4.,dz);
  col+=uFrost*vec3(.0055,.005,.0045);
  vec3 wn=uR*n;
  col+=uWord*vec3(.052,.042,.032)*(.7+.3*wn.y);                              // the wordmark holds a little light of its own
  col+=env(reflect(wd,wn))*(F+.05+uWord*.05)*curve;                          // only curved glass reflects: flat faces stay clear however they tilt
  float key=max(dot(wn,normalize(vec3(-.50,.72,.48))),0.), low=max(dot(wn,normalize(vec3(.62,-.62,.48))),0.);
  col+=curve*uShine*(pow(key,7.)*IVORY*.62+pow(low,6.)*HOT*.36);
  col+=uGlow*(uGlowC*.8*exp(-dz/(uE*.9))+uGlowC*.10*smoothstep(uB.y,-uB.y,p.y));
  col=col/(1.+max(max(col.r,col.g),col.b)*.22);
  float al=cov*uFade; o=vec4((sqrt(max(col,0.))+(hash(gl_FragCoord.xy)-.5)/220.)*al,al);
}`;

/* ---------- WebGL setup ---------- */
const cv = $('#gl'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
let P = {}, timer = null, quad, inst, roomT, roomF, blurT = [], blurF = [], sdfT, bw, bh;
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); }
  gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'b'); gl.bindAttribLocation(p, 2, 'k'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}
const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
function setupGL() {
  P = { wall: program(VS, WALL_FS), shadow: program(VS, SHADOW_FS), ball: program(BALL_VS, BALL_FS), blur: program(VS, BLUR_FS), copy: program(VS, COPY_FS), glass: program(VS, GLASS_FS) };
  quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(2, 1);
  roomT = tex(); blurT = [tex(), tex()]; sdfT = tex(); roomF = gl.createFramebuffer(); blurF = [gl.createFramebuffer(), gl.createFramebuffer()];
  timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
}

/* ---------- the wordmark as a distance map (how far each point is from the letters' edge) ---------- */
const word = { w: 0, h: 0, size: 0 };
function buildWord() {
  const N = 1400, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), font = '700 100px "DM Sans",sans-serif';
  g.font = font; g.letterSpacing = '4px'; const m = g.measureText('MIZAVO'), k = (N - 120) / (m.width - 4), H = Math.round(72 * k + 120);
  c.width = N; c.height = H; g.font = font.replace('100', (100 * k).toFixed(1)); g.letterSpacing = 4 * k + 'px'; g.fillStyle = '#fff'; g.fillText('MIZAVO', 60, H - 60);
  const px = g.getImageData(0, 0, N, H).data, INF = 1e12, out = new Float64Array(N * H), inn = new Float64Array(N * H);
  for (let i = 0; i < N * H; i++) { const a = px[i * 4 + 3] / 255; out[i] = a === 1 ? 0 : a === 0 ? INF : Math.max(0, .5 - a) ** 2; inn[i] = a === 1 ? INF : a === 0 ? 0 : Math.max(0, a - .5) ** 2; }
  const n = Math.max(N, H), f = new Float64Array(n), z = new Float64Array(n + 1), v = new Uint16Array(n);
  const pass = (A, o, st, len) => { v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = A[o];
    for (let q = 1, k = 0, s; q < len; q++) { f[q] = A[o + q * st]; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    for (let q = 0, k = 0; q < len; q++) { while (z[k + 1] < q) k++; A[o + q * st] = f[v[k]] + (q - v[k]) ** 2; } };
  for (const A of [out, inn]) { for (let x = 0; x < N; x++) pass(A, x, N, H); for (let y = 0; y < H; y++) pass(A, y * N, 1, N); }
  let d = new Float32Array(N * H); for (let i = 0; i < N * H; i++) d[i] = Math.sqrt(out[i]) - Math.sqrt(inn[i]);
  for (let r = 0; r < 26; r++) { const e = d.slice();   // smooth the map: soft domes, no creases
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; e[i] = (d[i] * 4 + d[i - 1] * 2 + d[i + 1] * 2 + d[i - N] * 2 + d[i + N] * 2 + d[i - N - 1] + d[i - N + 1] + d[i + N - 1] + d[i + N + 1]) / 16; } d = e; }
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-64, Math.min(64, d[i] + .6));
  gl.bindTexture(gl.TEXTURE_2D, sdfT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, N, H, 0, gl.RED, gl.FLOAT, d);
  word.w = N; word.h = H;
}

/* ---------- glass blocks, one per .g element ----------
   depth: half thickness; edge: how round the edge is; tilt: how far it leans;
   tint: [r,g,b,strength]; frost: 0 clear..1 frosted; dim: darkens the middle so text reads */
const KIND = {
  bar:    { depth: 10, edge: 9,  tilt: 1.2, frost: .95, dim: .45, tint: [.9, .86, .8, .004] },
  word:   { depth: 27, edge: 19, tilt: 8,   frost: .35, dim: 0,   tint: [1, .80, .62, .006], shine: 2 },
  frost:  { depth: 15, edge: 14, tilt: 2.2, frost: .95, dim: .48, tint: [.9, .86, .8, .004] },
  copper: { depth: 14, edge: 14, tilt: 2.2, frost: .95, dim: 0,   tint: [1, .36, .10, .045], lift: 22 },
  // the round: thin, dark, still panels, so the question and the balls are what you see
  bin:    { depth: 7,  edge: 7,  tilt: 0,   frost: 1,   dim: .66, tint: [.9, .86, .8, .004], shine: .45 },
  key:    { depth: 10, edge: 10, tilt: 0,   frost: 1,   dim: .30, tint: [.9, .86, .8, .004], shine: .7, lift: 8 },
  calm:   { depth: 7,  edge: 7,  tilt: 0,   frost: 1,   dim: .55, tint: [.9, .86, .8, .004], shine: .45 },
};
const blocks = $$('.g').map(el => ({ el, k: KIND[el.dataset.m], x: 0, y: 0, w: 0, h: 0, rx: 0, ry: 0, vx: 0, vy: 0, z: 0, vz: 0, glow: 0, glowTo: 0, fade: 1, fadeTo: 1, down: false, over: false }));
let V = { w: 0, h: 0 }, dpr = 1, quality = 1;
let ready = false;
function layout() {
  if (!ready) return;
  V = { w: innerWidth, h: innerHeight - 56 };
  for (const b of blocks) {
    b.on = b.el.offsetParent !== null; if (!b.on) continue;
    let x = 0, y = 0; for (let e = b.el; e && e.id !== 'stage'; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    b.w = b.el.offsetWidth; b.h = b.el.offsetHeight; b.x = x + b.w / 2; b.y = y + b.h / 2;
    b.rad = Math.min(parseFloat(getComputedStyle(b.el).borderTopLeftRadius) || 0, b.h / 2);
    if (b.k === KIND.word) { const s = Math.min(b.w * 1.03 / word.w, b.h * .92 / word.h); b.ws = s; b.gw = word.w * s; b.gh = word.h * s; b.sc = b.gw / 1150; }
    else { b.gw = b.w; b.gh = b.h; b.sc = Math.min(1, .55 + V.w / 2200); }
  }
  size(); setBins(); blocks.forEach(b => { b.blue = b.el === binEl[0] || b.el === ansEl[0]; }); wake();
}
function size() {
  dpr = Math.max(1.5, Math.min(V.w < 900 ? 3 : 2, devicePixelRatio || 1)) * quality;
  const w = Math.round(V.w * dpr), h = Math.round(V.h * dpr);
  if (!gl || cv.width === w && cv.height === h) return;
  cv.width = w; cv.height = h; { const k = 4 * dpr / 2; bw = Math.max(1, Math.round(w / k)); bh = Math.max(1, Math.round(h / k)); }   // same softness at every resolution
  const make = (t, f, w, h) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); };
  make(roomT, roomF, w, h); blurT.forEach((t, i) => make(t, blurF[i], bw, bh));
}

/* ---------- motion: springs for the glass, simple physics for the balls ---------- */
const mouse = { x: 0, y: 0, tx: 0, ty: 0, seen: false };
let light = 0, balls = [], bins = [], view = 'home', look = 'new', settled = false;
function moveBlocks(dt, t) {
  let moving = false;
  if (!mouse.seen && !still.matches) { mouse.tx = Math.sin(t * .5) * .55; mouse.ty = Math.cos(t * .37) * .4; }
  const f = 1 - Math.exp(-dt * 9); mouse.x += (mouse.tx - mouse.x) * f; mouse.y += (mouse.ty - mouse.y) * f;
  if (Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > .002) moving = true;
  const mx = (mouse.x * .5 + .5) * V.w, my = (.5 - mouse.y * .5) * V.h;
  for (const b of blocks) {
    if (!b.on) continue;
    const lx = Math.max(-1, Math.min(1, (mx - b.x) / (b.w * .5 + 160))), ly = Math.max(-1, Math.min(1, (my - b.y) / (b.h * .5 + 160)));
    const sway = view === 'home' && !still.matches ? 1 : 0, tilt = b.k.tilt * Math.PI / 180 * (b.over ? 1.35 : 1);
    const ty = lx * tilt + sway * Math.sin(t * .6 + b.x * .01) * .012, tx = ly * tilt + sway * Math.cos(t * .5 + b.y * .01) * .010;
    const tz = b.down ? -20 : (b.over && b.k.lift ? 16 : 0);
    for (const [p, v, to, s, d] of [['rx', 'vx', tx, 130, 15], ['ry', 'vy', ty, 130, 15], ['z', 'vz', tz, 420, 22]]) {
      b[v] += ((to - b[p]) * s - b[v] * d) * dt; b[p] += b[v] * dt;
      if (Math.abs(to - b[p]) > (p === 'z' ? .1 : .0004)) moving = true;
    }
    for (const p of ['glow', 'fade']) { const to = b[p + 'To']; if (Math.abs(to - b[p]) > .004) { b[p] += (to - b[p]) * (1 - Math.exp(-dt * 6)); moving = true; } else b[p] = to; }
    // the same camera in CSS: text sits on the front face of the block
    const dx = V.w / 2 - b.x, dy = V.h / 2 - b.y, z = b.z + (b.k.lift || 0);
    b.el.style.transform = `translate(${dx}px,${dy}px) perspective(${CAM}px) translate3d(${-dx}px,${-dy}px,${z}px) rotateX(${-b.rx}rad) rotateY(${b.ry}rad) translateZ(${b.k.depth * b.sc}px)`;
  }
  return moving;
}
function setBins() {
  bins = $$('.bin').map(el => blocks.find(b => b.el === el)).filter(b => b.on).map(b => ({ l: b.x - b.w / 2 + 12, r: b.x + b.w / 2 - 12, f: b.y + b.h / 2 - 12, t: b.y - b.h / 2 + 8, w: b.w }));
  if (view === 'home') {
    const n = V.w < 700 ? 6 : 9, w = blocks.find(b => b.k === KIND.word);
    balls = Array.from({ length: n }, (_, i) => ({ home: 1, i, r: Math.min(V.w, 1200) * (.020 + .016 * ((i * 7) % 5) / 4), c: i % 2, a: 1, x: 0, y: 0, cx: V.w * (.06 + .88 * (i + .5) / n), cy: w.y + (((i * 5) % 7) / 6 - .5) * w.gh * .8 }));
  } else for (const b of balls) if (b.bin != null && bins[b.bin]) { b.r = ballR(); b.x = Math.max(bins[b.bin].l + b.r, Math.min(bins[b.bin].r - b.r, b.x)); settled = false; }
}
const ballR = () => Math.max(9, Math.min(24, (bins[0]?.w || 500) / 22));
function moveBalls(dt, t) {
  if (view === 'home') { for (const b of balls) { b.x = b.cx + Math.sin(t * .22 + b.i * 1.7) * V.w * .07; b.y = b.cy + Math.cos(t * .29 + b.i * 2.3) * 34; } return !still.matches; }
  if (!balls.length || settled) return false;
  let moving = false; const st = dt / 3;
  for (let s = 0; s < 3; s++) {
    for (const b of balls) { b.age = (b.age || 0) + st; b.vy += 1900 * st; b.x += b.vx * st; b.y += b.vy * st; if (b.pop) { b.a -= st * 1.5; continue; }
      const B = bins[b.bin]; if (b.x < B.l + b.r) { b.x = B.l + b.r; b.vx *= -.3; } if (b.x > B.r - b.r) { b.x = B.r - b.r; b.vx *= -.3; }
      if (b.y > B.f - b.r) { b.y = B.f - b.r; b.vy *= Math.abs(b.vy) > 90 ? -.34 : 0; b.vx *= .985; } }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j]; if (a.bin !== b.bin || a.pop || b.pop) continue;
      const dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, q = dx * dx + dy * dy; if (q >= m * m || !q) continue;
      const d = Math.sqrt(q), nx = dx / d, ny = dy / d, o = (m - d) * .5; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const k = v * .58; a.vx += nx * k; a.vy += ny * k; b.vx -= nx * k; b.vy -= ny * k; }
    }
  }
  balls = balls.filter(b => b.a > 0 && b.y < V.h + 200);
  for (const b of balls) { if (!b.pop) { b.vx *= .996; } const m = Math.hypot(b.x - (b.ox ?? -99), b.y - (b.oy ?? -99)); if (m > .12) b.still = 0; else b.still = (b.still || 0) + 1; b.ox = b.x; b.oy = b.y; if (b.still < 14) moving = true; }
  if (!moving && !queue.length) settled = true;
  return true;
}

/* ---------- drawing ---------- */
const NDC = (x0, y0, x1, y1) => [x0 / V.w * 2 - 1, y0 / V.h * 2 - 1, x1 / V.w * 2 - 1, y1 / V.h * 2 - 1];
function use(pr, box = [-1, -1, 1, 1]) { gl.useProgram(pr.p); const u = pr.u; gl.uniform4fv(u.uBox, box); if (u.uV) gl.uniform2f(u.uV, V.w, V.h); if (u.uS) gl.uniform1f(u.uS, dpr); if (u.uT) gl.uniform1f(u.uT, light); if (u.uCalm) gl.uniform1f(u.uCalm, view === 'round' ? 1 : 0); return u; }
const bind = (n, t, loc) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, n); };
const tri = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
function shape(u, b) {
  const s = b.sc, z = b.z + (b.k.lift || 0), ca = Math.cos(b.rx), sa = Math.sin(b.rx), cb = Math.cos(b.ry), sb = Math.sin(b.ry);
  gl.uniform3f(u.uC, b.x - V.w / 2, V.h / 2 - b.y, z);
  gl.uniform3f(u.uB, b.gw / 2, b.gh / 2, b.k.depth * s);
  // CSS rotateX(-rx) rotateY(ry), rewritten for a y-up world
  if (u.uR) gl.uniformMatrix3fv(u.uR, false, [cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]);
  gl.uniform1f(u.uRad, b.rad); if (u.uE) gl.uniform1f(u.uE, b.k.edge * s); gl.uniform1f(u.uWord, b.ws ? 1 : 0);
  if (b.ws) gl.uniform3f(u.uWs, b.gw, b.gh, b.ws);
  bind(2, sdfT, u.uSdf);
}
function drawBalls() {
  if (!balls.length) return;
  const a = new Float32Array(balls.length * 6); balls.forEach((b, i) => a.set([b.x, V.h - b.y, b.r, 0, b.c, b.a * (b.bin == null ? 1 : Math.min(1, b.age * 5))], i * 6));
  gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); use(P.ball); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, balls.length);
}
let queries = [], gpuMs = 0;
function draw() {
  let q = null;
  if (timer && queries.length < 4) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
  gl.bindVertexArray(quad); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, roomF); gl.viewport(0, 0, cv.width, cv.height);
  use(P.wall); tri();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const b of blocks) if (b.on) { const m = 90, x = b.x, y = V.h - b.y, u = use(P.shadow, NDC(x - b.gw / 2 - m, y - b.gh / 2 - m, x + b.gw / 2 + m, y + b.gh / 2 + m)); shape(u, b); gl.uniform1f(u.uK, b.fade); gl.uniform1f(u.uCa, b.ws ? .10 : 0); tri(); }
  if (view === 'home') drawBalls();
  gl.disable(gl.BLEND); gl.viewport(0, 0, bw, bh);
  for (let i = 0; i < 4; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, blurF[i % 2]); const u = use(P.blur); gl.uniform2f(u.uN, bw, bh); const r = i < 2 ? 1 : 1.9; gl.uniform2f(u.uD, i % 2 ? 0 : r / bw, i % 2 ? r / bh : 0); bind(0, i ? blurT[(i + 1) % 2] : roomT, u.uA); tri(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
  let u = use(P.copy); gl.uniform2f(u.uN, cv.width, cv.height); bind(0, roomT, u.uA); tri();
  gl.enable(gl.BLEND);
  for (const b of blocks) if (b.on) {
    const c = b.k, m = 24 + b.gw * .06 + 20, x = b.x + (b.x - V.w / 2) * .03, y = V.h - b.y - (b.y - V.h / 2) * .03;
    u = use(P.glass, NDC(x - b.gw / 2 - m, y - b.gh / 2 - m, x + b.gw / 2 + m, y + b.gh / 2 + m)); shape(u, b);
    bind(0, roomT, u.uA); bind(1, blurT[1], u.uBl);
    gl.uniform1f(u.uFrost, c.frost); gl.uniform1f(u.uDim, c.dim); gl.uniform1f(u.uGlow, b.glow); gl.uniform1f(u.uFade, b.fade); gl.uniform4fv(u.uTint, c.tint); gl.uniform1f(u.uShine, c.shine ?? 1);
    if (b.blue) gl.uniform3f(u.uGlowC, .30, .46, .66); else gl.uniform3f(u.uGlowC, 1, .42, .14); tri();
  }
  if (view === 'round') drawBalls();
  if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
  if (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const d = queries.shift(); if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpuMs += (gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6 - gpuMs) * .1; gl.deleteQuery(d); }
}
const flat = $('#flatBalls'), fg = flat.getContext('2d');
function drawFlat() {
  const k = Math.min(2, devicePixelRatio || 1); if (flat.width !== Math.round(V.w * k) || flat.height !== Math.round(V.h * k)) { flat.width = Math.round(V.w * k); flat.height = Math.round(V.h * k); }
  fg.setTransform(k, 0, 0, k, 0, 0); fg.clearRect(0, 0, V.w, V.h);
  for (const b of balls) { const g = fg.createRadialGradient(b.x - b.r * .3, b.y - b.r * .4, 0, b.x - b.r * .3, b.y - b.r * .4, b.r * 1.5); (b.c ? ['#F1CDAE', '#B76935', '#5E3218'] : ['#DCE5EF', '#7F95AD', '#3B4C5E']).forEach((c, i) => g.addColorStop([0, .45, 1][i], c)); fg.globalAlpha = b.a; fg.fillStyle = g; fg.beginPath(); fg.arc(b.x, b.y, b.r, 0, 7); fg.fill(); }
  fg.globalAlpha = 1;
}

/* ---------- the loop: full speed while something moves, 30 a second when only the light drifts, and nothing at all when still ---------- */
let running = false, last = 0, lastDraw = 0, frames = 0, slow = 0, awakeUntil = 0, manual = false;
function wake() { awakeUntil = performance.now() + 500; if (ready && !running && !manual) { running = true; last = 0; requestAnimationFrame(tick); } }
function step(dt, now) {
  const t = now / 1000; feed(dt);
  const m = moveBlocks(dt, t), b = moveBalls(dt, t);
  if (view === 'home' && !still.matches) light += dt;
  return { m, b };
}
function tick(now) {
  if (document.hidden) { running = false; return; }
  const dt = last ? Math.min(.034, (now - last) / 1000) : .016, gap = now - last; 
  if (look === 'today') { last = now; if (view === 'home') { running = false; return; } feed(dt); const b = moveBalls(dt, 0); drawFlat(); frames++; if (b || queue.length) requestAnimationFrame(tick); else running = false; return; }
  const active = now < awakeUntil || view === 'round';
  if (!active && now - lastDraw < 31) { requestAnimationFrame(tick); return; }
  if (last && active) { slow = gap > 42 && gap < 1000 ? slow + 1 : Math.max(0, slow - .5); if (slow > 40 && quality > .7) { quality = Math.max(.7, quality - .15); slow = 0; size(); } }
  last = now; lastDraw = now;
  const { m, b } = step(dt, now); draw(); frames++;
  if (view === 'home' && !still.matches || m || b || queue.length || now < awakeUntil) requestAnimationFrame(tick); else running = false;
}

/* ---------- a sample round ---------- */
const QS = [
  { q: 'The Great Wall of China is visible from the Moon with the naked eye.', a: 1, votes: [38, 21], why: 'Fake. From that far away, even whole continents are hard to make out.' },
  { q: 'The Eiffel Tower is taller in summer than in winter.', a: 0, votes: [23, 34], why: 'Fact. Its iron expands in the heat, by up to about 15 cm.' },
];
let qi = 0, queue = [], count = [0, 0], pick = -1, open = true, feedT = 0, me = 2, ch = 1;
const binEl = $$('.bin'), ansEl = $$('.ans'), block = el => blocks.find(b => b.el === el);
function startRound() {
  const Q = QS[qi]; balls = []; count = [0, 0]; pick = -1; open = true; settled = false; feedT = 0; queue = [];
  const n = [...Q.votes]; while (n[0] + n[1]) { const s = Math.random() * (n[0] + n[1]) < n[0] ? 0 : 1; n[s]--; queue.push(s); }
  $('#qText').textContent = Q.q; $('#qTop').textContent = `Round ${3 + qi} of 5 · Fact or Fake`;
  $('#sayText').textContent = 'Chat is voting. Pick your answer.'; $('#saySub').textContent = 'Tap an answer, or press 1 or 2';
  for (const el of [...binEl, ...ansEl]) { el.classList.remove('won', 'lost'); const b = block(el); b.glowTo = 0; b.fadeTo = 1; }
  $('#next').hidden = true; tally(); layout();
}
function tally() { const n = count[0] + count[1]; binEl.forEach((el, i) => { el.querySelector('strong').textContent = n ? Math.round(count[i] / n * 100) + '%' : '0%'; el.querySelector('span').textContent = count[i] + (count[i] === 1 ? ' vote' : ' votes'); }); }
function drop(s) { const B = bins[s], r = ballR(); if (!B) return; balls.push({ bin: s, c: s, r, a: 1, x: B.l + r + Math.random() * (B.r - B.l - 2 * r), y: B.t + r, vx: (Math.random() - .5) * 120, vy: 60 }); count[s]++; settled = false; tally(); }
function feed(dt) { if (view !== 'round' || !queue.length) return; feedT -= dt; if (feedT <= 0) { feedT = open ? .15 : .03; drop(queue.shift()); } }
function choose(i) {
  if (!open || view !== 'round') return; open = false; pick = i; block(ansEl[i]).glowTo = .55; $('#sayText').textContent = `You picked ${i ? 'Fake' : 'Fact'}.`; $('#saySub').textContent = 'Last votes coming in'; wake();
  const mine = qi; setTimeout(() => { if (view === 'round' && !open && mine === qi) reveal(); }, 1900);
}
function reveal() {
  const a = QS[qi].a, l = 1 - a; while (queue.length) drop(queue.shift());
  binEl[a].classList.add('won'); ansEl[a].classList.add('won'); binEl[l].classList.add('lost');
  block(binEl[a]).glowTo = 1; block(ansEl[a]).glowTo = 1; block(ansEl[l]).glowTo = 0; block(ansEl[l]).fadeTo = .4; block(binEl[l]).fadeTo = .45;
  const bits = []; for (const b of balls) if (b.bin === l) for (let i = 0; i < 4; i++) bits.push({ pop: 1, c: b.c, a: 1, r: b.r * (.1 + Math.random() * .2), x: b.x, y: b.y, vx: (Math.random() - .5) * 760, vy: -Math.random() * 760 });
  balls = balls.filter(b => b.bin !== l).concat(bits); settled = false;
  const chatRight = count[a] > count[l]; if (pick === a) me++; if (chatRight) ch++; $('#sMe').textContent = me; $('#sCh').textContent = ch;
  $('#sayText').textContent = QS[qi].why; $('#saySub').textContent = `${pick === a ? 'You got it.' : 'You missed it.'} ${chatRight ? 'Chat got it too.' : 'Chat got fooled.'}`.replace('missed it. Chat got it too', 'missed it. Chat got it');
  $('#next').hidden = false; layout();
}

/* ---------- controls ---------- */
let wallOn = false;
function show(v) {
  view = v; document.body.className = 'v-' + v + (look === 'today' ? ' today' : '');
  $('#home').hidden = v !== 'home'; $('#round').hidden = v !== 'round'; $('#score').hidden = v !== 'round';
  $$('#view button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); $$('#look button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === look));
  if (look === 'today') { for (const b of blocks) b.el.style.transform = ''; if (v === 'home') Today.startLaunch(); else { Today.stopLaunch(); if (!wallOn) { wallOn = true; Today.ribbedGlass($('#wall'), $('#wall .rGlow'), $('#wall .rEdges'), 7, Today.warmLight); } } }
  else Today.stopLaunch();
  if (v === 'round') startRound(); else { queue = []; layout(); }
}
$('#look').onclick = e => { const b = e.target.closest('button'); if (b && gl) { look = b.dataset.v; busy = frames = 0; show(view); } };
const go = v => { if (location.hash.slice(1) !== v) location.hash = v; else show(v); };
$('#view').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
addEventListener('hashchange', () => show(location.hash === '#round' ? 'round' : 'home'));
$('#login').onclick = () => go('round');
$('#next').onclick = () => { qi = (qi + 1) % QS.length; startRound(); };
ansEl.forEach((el, i) => { el.onclick = () => choose(i); });
addEventListener('keydown', e => { if (e.key === '1' || e.key === '2') choose(+e.key - 1); });
for (const b of blocks) { b.el.addEventListener('pointerenter', () => { b.over = true; wake(); }); b.el.addEventListener('pointerleave', () => { b.over = b.down = false; wake(); }); b.el.addEventListener('pointerdown', () => { b.down = true; wake(); }); }
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') mouse.seen = false; for (const b of blocks) b.down = false; wake(); });
addEventListener('pointermove', e => { mouse.seen = true; mouse.tx = Math.max(-1, Math.min(1, e.clientX / V.w * 2 - 1)); mouse.ty = Math.max(-1, Math.min(1, 1 - e.clientY / V.h * 2)); wake(); }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { mouse.tx = mouse.ty = 0; wake(); });
addEventListener('resize', () => layout());
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
new ResizeObserver(() => layout()).observe($('#q'));
let statT = performance.now();
setInterval(() => { const n = performance.now(), s = (n - statT) / 1000; statT = n; const cpu = busy / s / 10, f = Math.round(frames / s); busy = frames = 0;
  $('#stat').textContent = look === 'today' ? `Processor ${cpu.toFixed(1)}%` : f < 2 ? 'Resting, nothing being redrawn' : `${f} fps · processor ${cpu.toFixed(1)}%` + (gpuMs ? ` · graphics ${gpuMs.toFixed(1)} ms` : '') + (quality < 1 ? ' · lighter' : '');
}, 1000);

const boot = () => { if (gl) { setupGL(); buildWord(); } else { look = 'today'; } ready = true; show(location.hash === '#round' ? 'round' : 'home'); };
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); look = 'today'; show(view); });
Promise.all([document.fonts.load('700 100px "DM Sans"'), document.fonts.load('500 40px Newsreader')]).then(boot, boot);
/* used by the screenshot script only: step the clock by hand */
window.__hand = { hold() { manual = true; running = false; }, js() { step(1 / 60, performance.now()); draw(); }, run(sec, mx, my, paint = true) { mouse.seen = true; mouse.tx = mx; mouse.ty = my; for (let i = 0; i < sec * 60; i++) step(1 / 60, (window.__c = (window.__c || 0) + 16.67)); if (paint) { draw(); gl.finish(); } }, paint() { draw(); gl.finish(); }, choose, get state() { return { ready, balls: balls.length, settled, quality }; } };
}
