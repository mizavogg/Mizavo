/* Mizavo — ribbed (reeded) glass (Dec 24, 2026), modelled on photos of the real thing: narrow, even ribs, each one a lens,
   with copper and blue balls drifting behind it.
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
// the scene behind the glass, in plain shapes with real edges: a copper sun, a smaller copper ball, a blue ball, and a
// slanted band of bronze light. They drift on slow loops. soft: how far behind the glass (0 touching it, 1 far away)
void orb(inout vec3 c,vec2 q,vec2 at,float r,float soft,vec3 hi,vec3 mid,vec3 lo){
  vec2 k=(q-at)/r; float d=length(k), s=length(k-vec2(-.30,.36));
  vec3 body=mix(mix(hi,mid,smoothstep(0.,.75,s)),lo,smoothstep(.55,1.5,s));
  c=mix(c,body,1.-smoothstep(1.-soft,1.+soft*.7,d));
}
vec3 scene(vec2 px){
  float t=uT; vec2 q=(px-uV*.5)/(sqrt(uV.x*uV.y)*.5), e=uV/(sqrt(uV.x*uV.y)*.5)*.5;       // e: the wall's half size
  vec3 c=mix(vec3(.0062,.0078,.0084),vec3(.030,.034,.034),smoothstep(-e.y,e.y,q.y));
  float b=q.y-q.x*.16-e.y*(.30+.10*sin(t*.17));                                              // the slanted band
  c+=COP*.30*(1.-smoothstep(.10,.26,abs(b)))*(.55+.45*sin(q.x*1.3+t*.21));
  c+=IVORY*.05*(1.-smoothstep(.02,.07,abs(b-.34)));
  orb(c,q,vec2(e.x*(.05+.52*sin(t*.23)),e.y*(.26+.14*cos(t*.31))),.62,.16,HOT*1.05,vec3(.60,.215,.062),vec3(.10,.028,.008));
  orb(c,q,vec2(e.x*(-.62+.30*cos(t*.19+1.)),e.y*(-.12+.20*sin(t*.27+2.))),.34,.10,vec3(.27,.40,.55),vec3(.085,.135,.20),vec3(.012,.019,.028));
  orb(c,q,vec2(e.x*(.70+.22*sin(t*.35+3.)),e.y*(-.20+.22*cos(t*.24+1.))),.27,.08,HOT*.8,vec3(.42,.14,.038),vec3(.06,.016,.005));
  return c;
}
// Reeded glass: every rib is a narrow lens that squeezes a wide slice of the scene into itself, more and more toward its
// edges. That is what breaks a curve into a row of tapering slivers.
vec3 satin(vec2 px){
  float cell=px.x/uRib, u=fract(cell)*2.-1., cx=(floor(cell)+.5)*uRib;
  float bend=u*(.62+.38*u*u*u*u); vec3 col;
  for(int i=0;i<3;i++) col[i]=scene(vec2(cx+bend*uRib*(3.1+.16*float(i)),px.y))[i];         // colours part slightly at the edges
  vec3 wide=(scene(vec2(cx-uRib*5.,px.y))+scene(vec2(cx+uRib*5.,px.y)))*.5;                  // light the rib gathers from both sides
  float a=abs(u), w=1.5/(uRib*uS);
  col*=.72+.34*(1.-a*a);
  col+=exp(-pow((u+.46)/.10,2.))*(wide*.70+.019);                                           // crisp bright line down each rib
  col+=exp(-pow((u-.62)/.07,2.))*(wide*.28+.007);                                           // and a fainter one on its far side
  col*=1.-.42*exp(-pow((u-.36)/.16,2.));                                                    // the darker flank between them
  return col*(1.-.80*smoothstep(.86-w,1.,a));                                               // the groove where two ribs meet
}
`;
/** Rib width for a wall this wide: narrow and even, 13px on phones up to 21px on wide screens. */
export const ribWidth = (w: number): number => Math.max(13, Math.min(21, 10 + w / 131));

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
 *  `after` can draw on top or cut the picture into a shape. 30 frames a second, only while on screen; one still frame with reduced motion. False if this browser can't draw it. */
export function satinPanel(box: HTMLElement, cv: HTMLCanvasElement, phase: number, after?: (g: CanvasRenderingContext2D, w: number, h: number) => void): boolean {
  if (shared === undefined) shared = painter();
  if (!shared) return false;
  const out = cv.getContext('2d')!;
  let W = 0, H = 0, dpr = 1, raf = 0, visible = false, last = -1e9;
  box.classList.add('satin');
  const frame = (now: number): void => {
    raf = 0;
    if (now - last >= 31) { last = now; shared?.(out, W, H, dpr, phase + (reduce.matches ? 0 : now / 1000)); after?.(out, cv.width, cv.height); }
    if (visible && !document.hidden && !reduce.matches) raf = requestAnimationFrame(frame);
  };
  const go = (): void => { cancelAnimationFrame(raf); last = -1e9; if (W && H && visible) raf = requestAnimationFrame(frame); };
  new ResizeObserver(() => {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr)); go();
  }).observe(cv);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; go(); }).observe(cv);
  document.addEventListener('visibilitychange', go);
  return true;
}
