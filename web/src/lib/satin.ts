/* Mizavo — satin ribbed glass (Dec 24, 2026): the wall of soft glass rods with copper light drifting behind it.
   The homepage hero (game/hero3d.ts) draws it as its background, and satinPanel() draws the same wall in the
   homepage's cards, so every piece of glass on the page is one material. One small WebGL2 canvas, kept off the page,
   paints every card in turn and is copied into each card's own canvas. */

/** Shader code: needs uV (size in px), uS (sharpness), uT (light clock) and uRib (rod width in px) from the program using it. */
export const SATIN = `
const vec3 COP=vec3(.62,.215,.065), HOT=vec3(1.,.42,.14), IVORY=vec3(.95,.84,.70), BLUE=vec3(.20,.31,.44);
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
`;
export const SATIN_WALL = `
uniform float uRib;
vec3 blob(vec2 p,vec2 c,vec2 r,vec3 col){ float d=length((p-c)/r); d=max(0.,1.-d); return col*d*d*(3.-2.*d); }
vec3 light(vec2 p){                         // the lamps behind the ribbed wall; p is 0..1 across the wall
  float t=uT; vec3 c=mix(vec3(.0068,.0082,.0086),vec3(.022,.025,.025),p.y);
  c+=blob(p,vec2(.52+.30*sin(t*.23),.60+.13*cos(t*.31)),vec2(.30,.66),HOT*.62);
  c+=blob(p,vec2(.20+.14*cos(t*.19+1.),.72+.1*sin(t*.27+2.)),vec2(.26,.52),COP*.60);
  c+=blob(p,vec2(.86+.08*sin(t*.35+3.),.34+.12*cos(t*.24+1.)),vec2(.20,.44),COP*.60);
  c+=blob(p,vec2(.08+.06*sin(t*.2),.16),vec2(.30,.46),BLUE*.20);
  return c;
}
vec3 satin(vec2 px){
  float u=fract(px.x/uRib)*2.-1.;
  vec3 n=vec3(u*.80,0.,sqrt(1.-u*u*.64)), col;            // each rib is a rod: it flips and magnifies the lamps behind it
  for(int i=0;i<3;i++){ vec3 r=refract(vec3(0.,0.,-1.),n,1./(1.45+.02*float(i))); col[i]=light((px+r.xy/max(-r.z,.2)*uRib*5.)/uV)[i]; }
  vec3 here=light(px/uV);
  col=mix(col,here,.45);
  col*=.52+.50*(1.-u*u);                                  // rounded shading: full in the middle, falling off softly to each side
  col+=exp(-pow((u+.42)/.34,2.))*(here*.26+.0016);        // one soft highlight down the left of every rod
  return col*(1.-.55*smoothstep(.66,1.,abs(u)));
}
`;
/** Rod width for a wall this wide: 21px on phones up to 26px on wide screens. */
export const ribWidth = (w: number): number => Math.min(26, 20 + w / 260);

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
const FS = `#version 300 es
precision highp float; uniform vec2 uV; uniform float uS,uT; out vec4 o;` + SATIN + SATIN_WALL + `
void main(){ o=vec4(sqrt(satin(gl_FragCoord.xy/uS))+(hash(gl_FragCoord.xy)-.5)/200.,1.); }`;

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
type Paint = (out: CanvasRenderingContext2D, w: number, h: number, dpr: number, t: number) => void;
let shared: Paint | null | undefined;   // undefined: not tried yet, null: this browser can't

function painter(): Paint | null {
  const cv = document.createElement('canvas');
  const g = cv.getContext('webgl2', { antialias: false, alpha: false, failIfMajorPerformanceCaveat: true });
  if (!g) return null;
  const p = g.createProgram()!;
  for (const [type, src] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]] as const) {
    const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s);
  }
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
  g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const at = (n: string) => g.getUniformLocation(p, n), uV = at('uV'), uS = at('uS'), uT = at('uT'), uRib = at('uRib');
  cv.addEventListener('webglcontextlost', () => { shared = null; });
  return (out, w, h, dpr, t) => {
    const pw = out.canvas.width, ph = out.canvas.height;
    if (cv.width < pw) cv.width = pw;
    if (cv.height < ph) cv.height = ph;
    g.viewport(0, 0, pw, ph); g.uniform2f(uV, w, h); g.uniform1f(uS, dpr); g.uniform1f(uT, t); g.uniform1f(uRib, ribWidth(w));
    g.drawArrays(g.TRIANGLES, 0, 3);
    out.drawImage(cv, 0, cv.height - ph, pw, ph, 0, 0, pw, ph);
  };
}

/** Fill `cv` (inside `box`) with the moving wall. `phase` starts each card at a different moment of the light's loop.
 *  30 frames a second, only while on screen; one still frame with reduced motion. False if this browser can't draw it. */
export function satinPanel(box: HTMLElement, cv: HTMLCanvasElement, phase: number): boolean {
  if (shared === undefined) shared = painter();
  if (!shared) return false;
  const out = cv.getContext('2d')!;
  let W = 0, H = 0, dpr = 1, raf = 0, visible = false, last = -1e9;
  box.classList.add('satin');
  const frame = (now: number): void => {
    raf = 0;
    if (now - last >= 31) { last = now; shared?.(out, W, H, dpr, phase + (reduce.matches ? 0 : now / 1000)); }
    if (visible && !document.hidden && !reduce.matches) raf = requestAnimationFrame(frame);
  };
  const go = (): void => { cancelAnimationFrame(raf); last = -1e9; if (W && H && visible) raf = requestAnimationFrame(frame); };
  new ResizeObserver(() => {
    W = box.clientWidth; H = box.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr)); go();
  }).observe(box);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; go(); }).observe(box);
  document.addEventListener('visibilitychange', go);
  return true;
}
