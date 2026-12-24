/* Mizavo — the 3D glass hero (homepage, logged out). Plain WebGL2, no library.
   Every frame has three steps, all on the graphics card:
   1. ROOM   the ribbed wall with drifting copper light, soft shadows and the floating balls, drawn into a texture
   2. BLUR   a small blurred copy of the room, for frosted glass and for the steep edges of clear glass
   3. GLASS  the MIZAVO letters, the menu, the bottom panel and the Log in button, each a solid rounded block. Every
             pixel finds the front of its block, bends by how steep the glass is there, and shows the room behind it.
   The ribs and lamps never react to the cursor; only the letters and panel lean a little toward it.
   If the browser has no fast WebGL2, start3d() returns false or calls onFail and launch.ts draws the flat glass instead. */

const CAM = 1500, WALL = -150;            // camera distance, and how far the wall sits behind the page (px)

/* ---------- shaders ---------- */
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uV; uniform float uS, uT;
const float CAM=${CAM}.0, WALL=${WALL}.0;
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
  if(uWord>.5){ vec2 q=p/uWs.xy+.5; vec2 k=clamp(q,vec2(.002),vec2(.998)); return textureLod(uSdf,vec2(k.x,1.-k.y),0.).r*uWs.z+length((q-k)*uWs.xy); }
  vec2 q=abs(p)-uB.xy+uRad; return min(max(q.x,q.y),0.)+length(max(q,0.))-uRad;
}
`;
const VS = `#version 300 es
in vec2 a; uniform vec4 uBox; void main(){ gl_Position=vec4(mix(uBox.xy,uBox.zw,a),0.,1.); }`;

const WALL_FS = COMMON + `out vec4 o;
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
  o=vec4(sqrt(col)+(hash(gl_FragCoord.xy)-.5)/200.,1.);
}`;
const SHADOW_FS = COMMON + SHAPE + `uniform float uCa; out vec4 o;
void main(){                                // what the block does to the wall behind it: a soft shadow with light focused inside its lower edge
  vec2 p=gl_FragCoord.xy/uS-uV*.5-uC.xy; float s=uB.z+26.;
  float d=flat2(p+vec2(-14.,34.)), sh=smoothstep(s,-s*.8,d);
  float ca=exp(-pow((d+s*.42)/(s*.20),2.))*smoothstep(uB.y*.5,-uB.y,p.y);
  o=vec4(sqrt(HOT)*ca*uCa, sh*.72);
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
const BLUR_FS = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uD; uniform vec2 uN; out vec4 o;
void main(){ vec2 p=gl_FragCoord.xy/uN; vec3 c=vec3(0.); float s=0.;
  for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/15.); c+=texture(uA,p+uD*float(i)).rgb*w; s+=w; } o=vec4(c/s,1.); }`;
const COPY_FS = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uN; out vec4 o; void main(){ o=vec4(texture(uA,gl_FragCoord.xy/uN).rgb,1.); }`;

const GLASS_FS = COMMON + SHAPE + `
uniform sampler2D uA,uBl; uniform float uFrost,uDim,uShine; uniform vec4 uTint; out vec4 o;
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
    float ch=mix(textureLod(uA,uv,0.)[i],textureLod(uBl,uv,0.)[i],fr); col[i]=ch*ch;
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
  col=col/(1.+max(max(col.r,col.g),col.b)*.22);
  float al=cov; o=vec4((sqrt(max(col,0.))+(hash(gl_FragCoord.xy)-.5)/220.)*al,al);
}`;


/* ---------- types and materials ---------- */
type Uniforms = Record<string, WebGLUniformLocation | null>;
interface Prog { p: WebGLProgram; u: Uniforms }
/** depth: half thickness · edge: how round · tilt: how far it leans (degrees) · frost: 0 clear..1 frosted
 *  dim: darkens the middle so text reads · tint: r, g, b, strength */
interface Material { depth: number; edge: number; tilt: number; frost: number; dim: number; shine: number; tint: [number, number, number, number] }
const WORD: Material = { depth: 27, edge: 19, tilt: 8, frost: 0.35, dim: 0, shine: 2, tint: [1, 0.8, 0.62, 0.006] };
const MENU: Material = { depth: 10, edge: 9, tilt: 0, frost: 0.95, dim: 0.45, shine: 1, tint: [0.9, 0.86, 0.8, 0.004] };
const PANEL: Material = { depth: 15, edge: 14, tilt: 2.2, frost: 0.95, dim: 0.48, shine: 1, tint: [0.9, 0.86, 0.8, 0.004] };
const COPPER: Material = { depth: 12, edge: 12, tilt: 0, frost: 0.95, dim: 0, shine: 1, tint: [1, 0.36, 0.1, 0.052] };
const LIFT = 14;                          // the Log in button floats this far above the panel
interface Block { m: Material; x: number; y: number; z: number; w: number; h: number; rad: number; sc: number; rx: number; ry: number; vx: number; vy: number; ws: number }
interface Ball { x: number; y: number; r: number; c: number; cx: number; cy: number; i: number }

const still = matchMedia('(prefers-reduced-motion: reduce)');
const word = { w: 0, h: 0 };

/** The letters as a distance map: for every point, how far it is from the letters' edge. Drawn once. */
function wordMap(): Float32Array {
  const N = 900, PAD = 40, font = '700 100px "DM Sans", system-ui, sans-serif';
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = font;
  const gap = 4, letters = [...'MIZAVO'], widths = letters.map(l => g.measureText(l).width);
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
  // smooth the map, so the letters are soft domes with no creases
  for (let r = 0; r < 11; r++) {
    const e = d.slice();
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * N + 1; x < N - 1; x++, i++)
      e[i] = (d[i] * 4 + (d[i - 1] + d[i + 1] + d[i - N] + d[i + N]) * 2 + d[i - N - 1] + d[i - N + 1] + d[i + N - 1] + d[i + N + 1]) / 16;
    d = e;
  }
  word.w = N; word.h = H;
  return d;
}

/* ---------- the hero itself (made once, then started and stopped) ---------- */
let gl: WebGL2RenderingContext | null = null, cv: HTMLCanvasElement, box: HTMLElement;
let bar: HTMLElement, btn: HTMLElement, mast: HTMLElement;
let progs: Record<'wall' | 'shadow' | 'ball' | 'blur' | 'copy' | 'glass', Prog>;
let roomT: WebGLTexture, sdfT: WebGLTexture, blurT: WebGLTexture[], roomF: WebGLFramebuffer, blurF: WebGLFramebuffer[], inst: WebGLBuffer;
let V = { w: 0, h: 0 }, dpr = 1, quality = 1, bw = 1, bh = 1;
let running = false, visible = true, ready = false, building = false, raf = 0, last = 0, lastDraw = 0, light = 0, slow = 0, activeUntil = 0;
let fail: () => void = () => {};
let W3: Block, MB: Block, PB: Block, CB: Block, balls: Ball[] = [];
const mouse = { x: 0, y: 0, tx: 0, ty: 0, seen: false };
const press = { z: 0, v: 0, down: false, over: false };

const block = (m: Material): Block => ({ m, x: 0, y: 0, z: 0, w: 0, h: 0, rad: 0, sc: 1, rx: 0, ry: 0, vx: 0, vy: 0, ws: 0 });

/** Compile every shader without freezing the page where the browser allows it. */
async function build(): Promise<boolean> {
  const g = gl!, par = g.getExtension('KHR_parallel_shader_compile');
  const src = { wall: [VS, WALL_FS], shadow: [VS, SHADOW_FS], ball: [BALL_VS, BALL_FS], blur: [VS, BLUR_FS], copy: [VS, COPY_FS], glass: [VS, GLASS_FS] };
  const made = Object.entries(src).map(([name, pair]) => {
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
  const tex = (): WebGLTexture => {
    const t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return t;
  };
  g.bindVertexArray(g.createVertexArray());
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  inst = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, inst);
  g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(1, 1);
  roomT = tex(); blurT = [tex(), tex()]; sdfT = tex();
  roomF = g.createFramebuffer()!; blurF = [g.createFramebuffer()!, g.createFramebuffer()!];
  const d = wordMap();
  g.bindTexture(g.TEXTURE_2D, sdfT); g.texImage2D(g.TEXTURE_2D, 0, g.R16F, word.w, word.h, 0, g.RED, g.FLOAT, d);
  return true;
}

function resize(): void {
  const g = gl!;
  dpr = Math.max(1.5, Math.min(V.w < 900 ? 3 : 2, devicePixelRatio || 1)) * quality;
  const w = Math.round(V.w * dpr), h = Math.round(V.h * dpr);
  if (cv.width === w && cv.height === h) return;
  cv.width = w; cv.height = h; bw = Math.max(1, Math.round(w / (2 * dpr))); bh = Math.max(1, Math.round(h / (2 * dpr)));   // same softness at every sharpness
  const make = (t: WebGLTexture, f: WebGLFramebuffer, tw: number, th: number): void => {
    g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, tw, th, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
  };
  make(roomT, roomF, w, h); blurT.forEach((t, i) => make(t, blurF[i], bw, bh));
}

/** Where an element sits inside the hero, ignoring its own 3D lean. */
function place(b: Block, e: HTMLElement): void {
  let x = 0, y = 0; for (let n: HTMLElement | null = e; n && n !== box && n !== document.body; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
  b.w = e.offsetWidth; b.h = e.offsetHeight; b.x = x + b.w / 2; b.y = y + b.h / 2;
  b.rad = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, b.h / 2, b.w / 2);
}
function layout(): void {
  V = { w: box.clientWidth, h: box.clientHeight }; if (!V.w || !V.h || !ready) return;
  place(MB, mast); place(PB, bar); place(CB, btn);
  const top = MB.y + MB.h / 2, bottom = PB.y - PB.h / 2, room = bottom - top;
  const s = Math.min(V.w * (V.w < 700 ? 0.94 : 0.82) / word.w, room * 0.86 / word.h, 1240 / word.w);
  W3.ws = s; W3.w = word.w * s; W3.h = word.h * s; W3.x = V.w / 2; W3.y = top + room * 0.5; W3.sc = W3.w / 1150;
  for (const b of [MB, PB, CB]) b.sc = Math.min(1, 0.55 + V.w / 2200);
  const n = V.w < 700 ? 6 : 9;
  balls = Array.from({ length: n }, (_, i) => ({ i, c: i % 2, x: 0, y: 0, r: Math.min(V.w, 1200) * (0.02 + 0.016 * ((i * 7) % 5) / 4), cx: V.w * (0.06 + 0.88 * (i + 0.5) / n), cy: W3.y + (((i * 5) % 7) / 6 - 0.5) * W3.h * 0.8 }));
  resize(); wake();
}

/** Springs for the lean, and the balls' slow float. */
function step(dt: number, t: number): void {
  if (still.matches) { mouse.tx = mouse.ty = 0; }
  else {
    light += dt;                                                                       // the color loop: always runs, whatever the cursor does
    if (!mouse.seen) { mouse.tx = Math.sin(t * 0.5) * 0.55; mouse.ty = Math.cos(t * 0.37) * 0.4; }
  }
  const f = 1 - Math.exp(-dt * 9); mouse.x += (mouse.tx - mouse.x) * f; mouse.y += (mouse.ty - mouse.y) * f;
  const mx = (mouse.x * 0.5 + 0.5) * V.w, my = (0.5 - mouse.y * 0.5) * V.h, lim = (v: number) => Math.max(-1, Math.min(1, v));
  for (const b of [W3, PB]) {
    const tilt = b.m.tilt * Math.PI / 180, ty = lim((mx - b.x) / (b.w * 0.5 + 160)) * tilt, tx = lim((my - b.y) / (b.h * 0.5 + 160)) * tilt;
    b.vx += ((tx - b.rx) * 130 - b.vx * 15) * dt; b.rx += b.vx * dt;
    b.vy += ((ty - b.ry) * 130 - b.vy * 15) * dt; b.ry += b.vy * dt;
  }
  press.v += (((press.down ? -9 : press.over ? 8 : 0) - press.z) * 420 - press.v * 22) * dt; press.z += press.v * dt;
  for (const b of balls) { b.x = b.cx + Math.sin(light * 0.22 + b.i * 1.7) * V.w * 0.07; b.y = b.cy + Math.cos(light * 0.29 + b.i * 2.3) * 34; }
  // the page's own text leans with the glass: the same camera, written as CSS
  const dx = V.w / 2 - PB.x, dy = V.h / 2 - PB.y, front = PB.m.depth * PB.sc, lift = LIFT * PB.sc + press.z;
  bar.style.transform = `translate(${dx}px,${dy}px) perspective(${CAM}px) translate(${-dx}px,${-dy}px) rotateX(${-PB.rx}rad) rotateY(${PB.ry}rad) translateZ(${front}px)`;
  btn.style.transform = `translateZ(${lift + CB.m.depth * CB.sc}px)`;
}

/* ---------- drawing ---------- */
type Box4 = [number, number, number, number];
function use(p: Prog, area: Box4 = [-1, -1, 1, 1]): Uniforms {
  const g = gl!, u = p.u; g.useProgram(p.p); g.uniform4fv(u.uBox ?? null, area);
  g.uniform2f(u.uV ?? null, V.w, V.h); g.uniform1f(u.uS ?? null, dpr); g.uniform1f(u.uT ?? null, light);
  return u;
}
function bind(n: number, t: WebGLTexture, loc: WebGLUniformLocation | null): void { const g = gl!; g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(loc ?? null, n); }
function shape(u: Uniforms, b: Block): void {
  const g = gl!, ca = Math.cos(b.rx), sa = Math.sin(b.rx), cb = Math.cos(b.ry), sb = Math.sin(b.ry);
  g.uniform3f(u.uC ?? null, b.x - V.w / 2, V.h / 2 - b.y, b.z);
  g.uniform3f(u.uB ?? null, b.w / 2, b.h / 2, b.m.depth * b.sc);
  g.uniformMatrix3fv(u.uR ?? null, false, [cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]);
  g.uniform1f(u.uRad ?? null, b.rad); g.uniform1f(u.uE ?? null, b.m.edge * b.sc); g.uniform1f(u.uWord ?? null, b.ws ? 1 : 0);
  g.uniform3f(u.uWs ?? null, b.w, b.h, b.ws || 1); bind(2, sdfT, u.uSdf);
}
const around = (b: Block, m: number, k: number): Box4 => {
  const x = b.x + (b.x - V.w / 2) * k, y = V.h - b.y - (b.y - V.h / 2) * k;
  return [(x - b.w / 2 - m) / V.w * 2 - 1, (y - b.h / 2 - m) / V.h * 2 - 1, (x + b.w / 2 + m) / V.w * 2 - 1, (y + b.h / 2 + m) / V.h * 2 - 1];
};
function draw(): void {
  const g = gl!, quad = (): void => g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  // the button rides on the leaning panel: same angles, moved to the panel's turned face
  const lx = CB.x - PB.x, ly = PB.y - CB.y, lz = PB.m.depth * PB.sc + LIFT * PB.sc + press.z;
  const ca = Math.cos(PB.rx), sa = Math.sin(PB.rx), cb = Math.cos(PB.ry), sb = Math.sin(PB.ry);
  const btnB: Block = { ...CB, rx: PB.rx, ry: PB.ry, x: PB.x + cb * lx + sb * lz, y: PB.y - (sa * sb * lx + ca * ly - sa * cb * lz), z: -ca * sb * lx + sa * ly + ca * cb * lz };

  g.disable(g.BLEND); g.bindFramebuffer(g.FRAMEBUFFER, roomF); g.viewport(0, 0, cv.width, cv.height); use(progs.wall); quad();
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  for (const b of [MB, W3, PB]) { const u = use(progs.shadow, around(b, 90, 0)); shape(u, b); g.uniform1f(u.uCa ?? null, b.ws ? 0.1 : 0); quad(); }
  const a = new Float32Array(balls.length * 4); balls.forEach((b, i) => a.set([b.x, V.h - b.y, b.r, b.c], i * 4));
  g.bindBuffer(g.ARRAY_BUFFER, inst); g.bufferData(g.ARRAY_BUFFER, a, g.DYNAMIC_DRAW); use(progs.ball); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, balls.length);

  g.disable(g.BLEND); g.viewport(0, 0, bw, bh);
  for (let i = 0; i < 4; i++) {
    g.bindFramebuffer(g.FRAMEBUFFER, blurF[i % 2]); const u = use(progs.blur), r = i < 2 ? 1 : 1.9;
    g.uniform2f(u.uN ?? null, bw, bh); g.uniform2f(u.uD ?? null, i % 2 ? 0 : r / bw, i % 2 ? r / bh : 0); bind(0, i ? blurT[(i + 1) % 2] : roomT, u.uA); quad();
  }
  g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height);
  const c = use(progs.copy); g.uniform2f(c.uN ?? null, cv.width, cv.height); bind(0, roomT, c.uA); quad();
  g.enable(g.BLEND);
  for (const b of [MB, W3, PB, btnB]) {
    const u = use(progs.glass, around(b, 44 + b.w * 0.06, 0.03)); shape(u, b); bind(0, roomT, u.uA); bind(1, blurT[1], u.uBl);
    g.uniform1f(u.uFrost ?? null, b.m.frost); g.uniform1f(u.uDim ?? null, b.m.dim); g.uniform1f(u.uShine ?? null, b.m.shine); g.uniform4fv(u.uTint ?? null, b.m.tint); quad();
  }
}

/* ---------- the loop: full speed while the cursor or a finger moves, 30 frames a second otherwise (kinder to OBS) ---------- */
function frame(now: number): void {
  raf = 0; if (!running || !visible || document.hidden || !ready) return;
  const active = now < activeUntil;
  if (active || now - lastDraw >= 31) {
    const gap = last ? now - last : 16; last = now; lastDraw = now;
    // struggling (under about 24 frames a second for a while): draw a little less sharp, and if that isn't enough use the flat glass
    slow = gap > 42 && gap < 1000 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40) { slow = 0; if (quality > 0.7) { quality -= 0.15; resize(); } else { fail(); return; } }
    step(Math.min(0.05, gap / 1000), now / 1000); draw(); cv.style.opacity = '1';
  }
  if (!still.matches) raf = requestAnimationFrame(frame);
}
function wake(): void { if (!raf && running && ready) { last = 0; lastDraw = -1e9; raf = requestAnimationFrame(frame); } }

function onMove(e: PointerEvent): void {
  if (!running || !visible || still.matches) return;
  const r = box.getBoundingClientRect(), lim = (v: number) => Math.max(-1, Math.min(1, v));
  mouse.seen = true; mouse.tx = lim((e.clientX - r.left) / r.width * 2 - 1); mouse.ty = lim(1 - (e.clientY - r.top) / r.height * 2);
  activeUntil = performance.now() + 600; wake();
}
const letGo = (e: PointerEvent): void => { press.down = false; if (e.pointerType !== 'mouse') mouse.seen = false; };

/** Start the 3D hero. Returns false straight away if this browser can't draw it. */
export function start3d(host: HTMLElement, onFail: () => void): boolean {
  if (!gl) {
    box = host; bar = host.querySelector('.glassBar')!; btn = host.querySelector('#loginBtn')!; mast = document.querySelector('.mast')!;
    cv = document.createElement('canvas'); cv.className = 'g3d'; cv.setAttribute('aria-hidden', 'true');
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    box.prepend(cv);
    [W3, MB, PB, CB] = [block(WORD), block(MENU), block(PANEL), block(COPPER)];
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (running) fail(); });
    addEventListener('pointermove', onMove, { passive: true }); addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
    document.documentElement.addEventListener('pointerleave', () => { mouse.seen = false; });
    btn.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') press.over = true; });
    btn.addEventListener('pointerleave', () => { press.over = press.down = false; });
    btn.addEventListener('pointerdown', () => { press.down = true; });
    document.addEventListener('visibilitychange', wake); still.addEventListener('change', wake);
    const ro = new ResizeObserver(() => { if (running) layout(); }); for (const n of [box, bar, btn, mast]) ro.observe(n);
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
  if (bar) { bar.style.transform = ''; btn.style.transform = ''; }
}
