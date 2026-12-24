/* Mizavo café homepage mockup. Three parts: materials (tile, wood, floor and ribbed glass, WebGL),
   the counter scale in the hero, and the sample round with glass jars. */
{
const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(2, devicePixelRatio || 1), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- materials ---------- */
const COMMON = `precision highp float;uniform vec2 R;uniform float T,D,M,C;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}
vec3 hx(float r,float g,float b){return vec3(r,g,b)/255.;}`;

const STATIC = COMMON + `
vec3 tile(vec2 p){
  float sh=1.;
  if(C>.5){float c=min(90.,R.x*.14);float e=min(p.x,R.x-p.x);
    if(e<c){float t=(c-e)/c;float a=asin(min(t,.999))*c;p.x=p.x<R.x*.5?c-a:R.x-c+a;sh=sqrt(1.-t*t)*.85+.15;}}
  vec2 s=vec2(R.x<700.?30.:38.,R.x<700.?88.:108.);
  vec2 q=p+vec2(4.,-6.),id=floor(q/s),f=fract(q/s)*s;
  vec2 e=min(f,s-f);float ed=min(e.x,e.y),grout=smoothstep(.4,1.3,ed);
  float h=h2(id+3.);
  vec2 n=(vec2(h2(id+9.),h2(id+17.))-.5)*.5;
  n+=(vec2(fb(q*.045+id*5.),fb(q*.045+id*5.+31.))-.5)*1.1;
  n.x+=(1.-smoothstep(0.,6.,e.x))*(f.x<s.x*.5?-.7:.7);n.y+=(1.-smoothstep(0.,6.,e.y))*(f.y<s.y*.5?-.7:.7);
  vec3 b=mix(hx(38.,17.,9.),hx(86.,40.,20.),h*h*.75+.25*fb(q*.03));
  float top=exp(-p.y/(R.y*.30));
  vec3 c=b*(.36+1.5*top);
  float sp=0.;
  for(int i=0;i<4;i++){float x=R.x*(.14+.24*float(i));sp+=exp(-pow((p.x-x+n.x*95.)/(26.+R.x*.012),2.))*exp(-pow((p.y-R.y*.30+n.y*150.)/(R.y*.34),2.));}
  c+=hx(255.,196.,140.)*sp*.13*(.75+.4*fb(q*.06));
  c+=hx(255.,190.,120.)*top*.12*smoothstep(.3,1.,fb(q*.05+n*3.));
  return mix(hx(12.,8.,6.),c,grout)*sh;
}
vec3 wood(vec2 p){
  float w=R.x<700.?R.x/3.:R.x/6.;float id=floor(p.x/w),x=fract(p.x/w)*w,e=min(x,w-x);
  float o=h1(id+2.)*300.;
  float g=fb(vec2((p.x+o)*.05+2.6*fb(vec2(p.x*.006+o,p.y*.0022)),p.y*.004+o));
  float fine=ns(vec2(p.x*.9,p.y*.018+o));
  vec3 c=mix(hx(27.,15.,9.),hx(70.,38.,21.),smoothstep(.2,.8,g)*.75+fine*.25);
  c*=.72+.4*exp(-pow((p.y/R.y-.18)/.4,2.))+.12*h1(id);
  c*=mix(.25,1.,smoothstep(0.,2.5,e));c+=hx(201.,138.,87.)*.10*smoothstep(1.4,0.,abs(e-3.4));
  return c;
}
vec3 flr(vec2 p){
  float hz=-R.y*.62;float z=1./(p.y-hz);float k=R.y*5.2;
  vec2 u=vec2((p.x-R.x*.5)*z*4.2,z*k);vec2 g=fract(u*.5)*2.;
  float a=step(1.,g.x),b=step(1.,g.y),ch=mix(.4,abs(a-b),smoothstep(.02,.42,p.y/R.y));
  float v=fb(u*3.+vec2(ch*9.));vec3 c=mix(hx(20.,17.,15.),hx(196.,182.,164.),ch)*(.72+.5*v);
  vec2 f=fract(u);float gr=min(min(f.x,1.-f.x),min(f.y,1.-f.y));c*=.55+.45*smoothstep(0.,.03,gr);
  float l=p.y/R.y;return c*(.10+.9*smoothstep(0.,.95,l))*mix(vec3(1.),hx(255.,214.,170.),.6);
}
vec3 rib(vec2 p){
  float w=R.x<700.?14.:19.,id=floor(p.x/w),t=fract(p.x/w)*2.-1.;vec2 u=vec2((id+.5)*w+t*w*1.3,p.y)/R;
  vec3 c=mix(hx(27.,31.,33.),hx(15.,18.,19.),smoothstep(0.,.8,u.y));
  vec2 a=(u-vec2(.93,.08))*vec2(1.7,1.5),b=(u-vec2(.05,.55))*vec2(2.2,1.5);
  c+=hx(183.,105.,53.)*.55*exp(-dot(a,a)*2.6)+hx(127.,149.,173.)*.20*exp(-dot(b,b)*3.);
  float l=dot(c,vec3(.33));c*=1.-.45*pow(abs(t),6.);
  c+=hx(245.,226.,205.)*(.02+.30*l)*exp(-pow((t+.55)/.2,2.));
  return c+(h2(p)-.5)*.012;}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D;gl_FragColor=vec4(M<.5?tile(p):M<1.5?wood(p):M<2.5?flr(p):rib(p),1.);}`;

/* the room behind the ribbed glass: warm light, shelves, and chat as a crowd */
const GLASS = COMMON + `
float crowd(vec2 u,float cell,float seed,float base,float bl){
  float m=0.;float id=floor(u.x/cell);
  for(int k=-1;k<=1;k++){float i=id+float(k);float r=h1(i+seed),r2=h1(i*1.7+seed+5.);
    float x=(i+.5+(r-.5)*.5)*cell+sin(T*(.25+.3*r)+r*20.)*cell*.07;
    float y=base-r2*.13+sin(T*(.8+r)+r2*9.)*.008;float s=cell*(.25+.05*r);
    vec2 d=u-vec2(x,y);
    m=max(m,smoothstep(bl,-bl,length(d*vec2(1.12,.9))-s*.62));
    m=max(m,smoothstep(bl,-bl,length(vec2(max(abs(d.x)-s*.55,0.),max(-(d.y-s*1.28),0.)))-s*.62));
  }return m;}
vec3 scene(vec2 u,float asp){
  float y=u.y;
  vec3 c=mix(hx(24.,13.,8.),hx(150.,78.,38.),smoothstep(.02,.62,y));
  float a=u.x-asp*(.5+.30*sin(T*.11)),b=u.x-asp*(.16+.10*sin(T*.09+2.)),d=u.x-asp*(.88+.08*sin(T*.13+4.));
  c+=hx(240.,140.,66.)*.75*exp(-a*a*3.2-pow((y-.42)*2.6,2.));
  c=mix(c,hx(92.,120.,152.),.85*exp(-b*b*9.-pow((y-.50)*2.7,2.)));
  c=mix(c,hx(110.,136.,166.),.55*exp(-d*d*14.-pow((y-.36)*3.,2.)));
  float sx=u.x*2.3+.3,si=floor(sx);vec2 l=vec2((fract(sx)-.5)/2.3,y-.50-.05*h1(si));
  c+=hx(255.,214.,150.)*.85*smoothstep(.055,.0,length(l)-.02);
  c+=hx(255.,190.,120.)*.5*exp(-pow((y-.60)*46.,2.));
  c=mix(c,hx(74.,38.,22.),.80*crowd(u+vec2(.17,0.),.27,3.,.66,.022));
  c=mix(c,hx(15.,11.,10.),.95*crowd(u,.40,11.,.77,.014));
  return c;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y*D-gl_FragCoord.y)/D;
  float w=clamp(R.x/62.,11.,18.);float id=floor(p.x/w),t=fract(p.x/w)*2.-1.;
  float lens=t*(1.+.55*t*t);
  float x=(id+.5)*w+lens*w*1.55;
  vec2 u=vec2(x,p.y)/R.y;float asp=R.x/R.y;
  vec3 c=scene(u,asp);
  float e=abs(t);
  c*=1.06-.62*pow(e,7.)-.13*t;
  float lum=dot(c,vec3(.3,.5,.2));
  c+=(hx(255.,232.,205.)*(.05+.42*lum))*exp(-pow((t+.52)/.13,2.));
  c+=(hx(255.,232.,205.)*(.01+.16*lum))*exp(-pow((t-.68)/.08,2.));
  c*=.95+.07*h2(gl_FragCoord.xy);
  gl_FragColor=vec4(c,1.);}`;

function program(cv, frag, opt) {
  const gl = cv.getContext('webgl', opt); if (!gl) return null;
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, frag]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; }
    gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n), U = { R: u('R'), T: u('T'), D: u('D'), M: u('M'), C: u('C') };
  return (w, h, d, t = 0, m = 0, c = 0) => {
    const W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H); gl.uniform2f(U.R, w, h); gl.uniform1f(U.T, t); gl.uniform1f(U.D, d); gl.uniform1f(U.M, m); gl.uniform1f(U.C, c); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
// tile, wood and floor never move: drawn once per size, then kept as plain pictures
const off = document.createElement('canvas'), mat = program(off, STATIC, { preserveDrawingBuffer: true });
function materials() {
  if (!mat) return;
  document.querySelectorAll('canvas[data-mat]').forEach(cv => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || (cv.w === w && cv.h === h)) return; cv.w = w; cv.h = h;
    const d = Math.min(DPR, 4000 / Math.max(w, h)); mat(w, h, d, 0, +cv.dataset.mat, cv.dataset.curve ? 1 : 0);
    cv.width = off.width; cv.height = off.height; cv.getContext('2d').drawImage(off, 0, 0);
  });
}

/* ---------- balls ---------- */
const sprite = (a, b, c) => { const s = document.createElement('canvas'); s.width = s.height = 128; const x = s.getContext('2d'), g = x.createRadialGradient(44, 36, 3, 60, 60, 66);
  g.addColorStop(0, a); g.addColorStop(.36, b); g.addColorStop(1, c); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,225,190,.28)'; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 58, .5, 2.2); x.stroke(); return s; };
const BALL = [sprite('#F1F7FC', '#8AA2BC', '#2f3c4a'), sprite('#FFE0C2', '#C9743C', '#4d2510')];
const ball = (x, k, px, py, r) => x.drawImage(BALL[k], px - r, py - r, r * 2, r * 2);

// sample profile pictures, drawn here; the real game shows each viewer's own Twitch picture, ringed in the answer's color
const PICS = [
  ['#E7C39B', x => { x.fillStyle = '#2b2320'; x.beginPath(); x.moveTo(30, 62); x.lineTo(34, 22); x.lineTo(56, 40); x.lineTo(74, 40); x.lineTo(96, 22); x.lineTo(98, 62); x.arc(64, 72, 36, -.2, 3.4); x.fill(); x.fillStyle = '#E9D98A'; for (const a of [50, 78]) { x.beginPath(); x.ellipse(a, 68, 6, 8, 0, 0, 7); x.fill(); } }],
  ['#4c6078', x => { x.fillStyle = '#F2E8DC'; x.beginPath(); x.moveTo(34, 104); x.lineTo(34, 58); x.arc(64, 56, 30, Math.PI, 0); x.lineTo(94, 104); x.lineTo(79, 92); x.lineTo(64, 104); x.lineTo(49, 92); x.fill(); x.fillStyle = '#1c2229'; for (const a of [53, 75]) { x.beginPath(); x.arc(a, 58, 5.5, 0, 7); x.fill(); } }],
  ['#8FB39A', x => { x.fillStyle = '#3a2418'; x.beginPath(); x.arc(64, 48, 26, 0, 7); x.fill(); x.fillStyle = '#C98A5E'; x.beginPath(); x.arc(64, 56, 20, 0, 7); x.fill(); x.fillStyle = '#7a3f1c'; x.beginPath(); x.ellipse(64, 116, 40, 34, 0, 0, 7); x.fill(); x.strokeStyle = '#121516'; x.lineWidth = 7; x.beginPath(); x.arc(64, 50, 29, Math.PI, 0); x.stroke(); x.fillStyle = '#121516'; x.fillRect(30, 46, 11, 22); x.fillRect(87, 46, 11, 22); }],
  ['#D9826E', x => { x.fillStyle = '#FBE3B8'; x.beginPath(); x.arc(64, 60, 24, 0, 7); x.fill(); x.fillStyle = '#4b3550'; x.fillRect(0, 74, 128, 54); x.fillStyle = '#FBE3B8'; for (const [w, y] of [[36, 82], [24, 92], [13, 102]]) x.fillRect(64 - w / 2, y, w, 4); }],
  ['#A99BC9', x => { x.fillStyle = '#E4E0EA'; x.beginPath(); x.roundRect(34, 42, 60, 48, 12); x.fill(); x.fillRect(61, 26, 6, 18); x.beginPath(); x.arc(64, 25, 7, 0, 7); x.fill(); x.fillStyle = '#2a2436'; x.beginPath(); x.roundRect(42, 52, 44, 20, 9); x.fill(); x.fillStyle = '#8FE0D0'; for (const a of [53, 75]) { x.beginPath(); x.arc(a, 62, 5, 0, 7); x.fill(); } }],
  ['#F2E8DC', x => { x.fillStyle = '#B5432F'; x.beginPath(); x.arc(64, 62, 36, Math.PI, 0); x.closePath(); x.fill(); x.fillStyle = '#fff6ea'; for (const [a, b, q] of [[50, 48, 7], [74, 42, 6], [84, 55, 4]]) { x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); } x.fillStyle = '#D9C3A4'; x.beginPath(); x.roundRect(50, 62, 28, 38, 10); x.fill(); }]
].map(([bg, art]) => [0, 1].map(k => { const s = document.createElement('canvas'); s.width = s.height = 128; const x = s.getContext('2d'); x.save(); x.beginPath(); x.arc(64, 64, 60, 0, 7); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, 128, 128); art(x);
  let g = x.createRadialGradient(44, 34, 2, 44, 34, 46); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); g = x.createRadialGradient(56, 50, 36, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.restore();
  x.strokeStyle = ['#9DB5CE', '#D9824A'][k]; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 59, 0, 7); x.stroke(); return s; }));
const vote = (x, b) => b.p < 0 ? ball(x, b.k, b.x, b.y, b.r) : x.drawImage(PICS[b.p][b.k], b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);

/* ---------- hero: ribbed glass and counter scale ---------- */
const hero = document.querySelector('.hero'), win = $('window'), sc = $('scale'), sx = sc.getContext('2d'), glass = program($('glass'), GLASS);
const LIGHTS = new URLSearchParams(location.search).get('name') !== 'mosaic'; // default: bulb letters on a rail; ?name=mosaic: a tiled band above the window
hero.classList.toggle('lit', LIGHTS);
let W = 0, H = 0, base = 0, wTop = 0, wH = 0;
const scaleK = () => clamp(wH / 340, .8, 1.25) * (W < 420 ? .95 : 1);
function fitHero() {
  W = hero.clientWidth; H = hero.clientHeight; wTop = win.offsetTop; wH = win.clientHeight; base = wTop + wH + 5;
  sc.width = W * DPR; sc.height = H * DPR; sc.style.width = W + 'px'; sc.style.height = H + 'px';
  drawName();
}
// each letter as centre lines on a 0-100 tall grid: [advance, ...strokes]; bulbs are spaced along the strokes
const LETTERS = [[92, [[0, 100], [0, 0], [46, 62], [92, 0], [92, 100]]], [0, [[0, 0], [0, 100]]], [70, [[0, 0], [70, 0], [0, 100], [70, 100]]], [88, [[0, 100], [44, 0], [88, 100]], [[17, 66], [71, 66]]], [88, [[0, 0], [44, 100], [88, 0]]],
  [100, Array.from({ length: 49 }, (_, i) => [50 + 50 * Math.sin(i / 48 * 6.2832), 50 - 50 * Math.cos(i / 48 * 6.2832)])]];
function along(pts, gap) { // evenly spaced points, always one on each end
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1], n = Math.max(1, Math.round(tot / gap)), out = []; let j = 1;
  for (let i = 0; i <= n; i++) { const d = tot * i / n; while (j < L.length - 1 && L[j] < d) j++; const t = (d - L[j - 1]) / (L[j] - L[j - 1]); out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]); }
  return out;
}
const ext = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [b[0] + (b[0] - a[0]) / l * 24, b[1] + (b[1] - a[1]) / l * 24]; };
function drawName() {
  if (!LIGHTS) return mosaic($('sign'), W < 700 ? 4 : 6.4, true);
  const cv = $('lights'), c = cv.getContext('2d'), GAP = 47, total = LETTERS.reduce((n, l) => n + l[0], 0) + GAP * 5, small = W < 700;
  cv.width = W * DPR; cv.height = wH * DPR; c.scale(DPR, DPR);
  const room = wH - 158 * scaleK(), z = Math.min((W * (small ? .84 : .62)) / (total + 26), room * .5 / 126), x0 = (W - total * z) / 2, y0 = Math.max(small ? 40 : 34, (room - 100 * z) / 2 - 4), rail = y0 + 114 * z;
  const metal = (y, h) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#F0BE8E'); g.addColorStop(.35, '#B76935'); g.addColorStop(1, '#4a2410'); return g; };
  const glow = c.createRadialGradient(W / 2, 0, 0, W / 2, 0, total * z * .62); glow.addColorStop(0, 'rgba(20,10,5,.72)'); glow.addColorStop(1, 'rgba(20,10,5,0)');
  c.save(); c.translate(0, y0 + 50 * z); c.scale(1, .42); c.fillStyle = glow; c.fillRect(0, -W, W, W * 2); c.restore();
  // rods from the canopy, and the rail the letters stand on
  for (const x of [x0 - 20 * z, x0 + total * z + 20 * z]) { c.fillStyle = '#8a4d26'; c.fillRect(x - 1.5, 0, 3, rail); }
  c.shadowColor = '#000a'; c.shadowBlur = 14; c.shadowOffsetY = 7; c.fillStyle = metal(rail, 8); c.beginPath(); c.roundRect(x0 - 26 * z, rail, total * z + 52 * z, small ? 5 : 8, 4); c.fill();
  // each layer is cut flat at the top, bottom and sides, so points and corners end in clean edges with an even rim
  const line = (w, fill) => { let x = x0; c.lineWidth = w * z; c.strokeStyle = fill; c.miterLimit = 10; const e = w / 2;
    LETTERS.forEach(([adv, ...st], n) => { const side = e + (n === 3 || n === 4 ? 9 : 0); c.save(); c.beginPath(); c.rect(x - side * z, y0 - e * z, (adv + side * 2) * z, (100 + e * 2) * z); c.clip(); c.beginPath();
      for (const s of st) { const bar = n === 3 && s === st[1], q = n === 5 ? s.slice(0, -1) : bar ? s : [ext(s[1], s[0]), ...s, ext(s[s.length - 2], s[s.length - 1])]; q.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](x + p[0] * z, y0 + p[1] * z)); if (n === 5) c.closePath(); }
      c.stroke(); c.restore(); x += (adv + GAP) * z; }); };
  c.shadowColor = 'transparent';
  line(28, metal(y0 - 14 * z, 128 * z)); line(21, '#3a1b0d'); line(18.5, '#7d3f1c');
  const R = 4.7 * z; c.globalCompositeOperation = 'lighter';
  const bulbs = []; { let x = 0; for (const [adv, ...st] of LETTERS) { for (const s of st) for (const q of along(s, 15.5)) if (!bulbs.some(b => Math.hypot(b[0] - x - q[0], b[1] - q[1]) < 9)) bulbs.push([x + q[0], q[1]]); x += adv + GAP; } }
  for (const [bx, by] of bulbs) { const x = x0 + bx * z, y = y0 + by * z, g = c.createRadialGradient(x, y, 0, x, y, R * 3.4); g.addColorStop(0, 'rgba(255,190,110,.5)'); g.addColorStop(1, 'rgba(255,150,70,0)'); c.fillStyle = g; c.fillRect(x - R * 4, y - R * 4, R * 8, R * 8); }
  c.globalCompositeOperation = 'source-over';
  for (const [bx, by] of bulbs) { const x = x0 + bx * z, y = y0 + by * z, g = c.createRadialGradient(x - R * .25, y - R * .3, 0, x, y, R); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#FFF0D2'); g.addColorStop(1, '#F3B878'); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }
}
const slots = []; for (let row = 0, n = 6; n > 2; n--, row++) for (let i = 0; i < n; i++) slots.push([(i - (n - 1) / 2) * 17.4, -9 - row * 15]);
const S = { n: 7, tilt: 0, v: 0, fly: [], wait: 1, mode: 'in' }, KEEP = 4;
function tickScale(dt) {
  S.wait -= dt;
  if (S.wait < 0) {
    if (S.mode === 'in') {
      if (S.n + S.fly.length < slots.length) { S.fly.push({ t: 0, i: S.n + S.fly.length }); S.wait = rnd(.4, .9); }
      else if (!S.fly.length) { S.mode = 'out'; S.wait = 3; }
    } else if (S.n > KEEP) { S.n--; S.fly.push({ t: 0, i: S.n, back: true }); S.wait = .13; }
    else if (!S.fly.length) { S.mode = 'in'; S.wait = 1.8; }
  }
  for (const f of S.fly) f.t += dt / (f.back ? .7 : .95);
  while (S.fly[0] && S.fly[0].t >= 1) { if (!S.fly.shift().back) { S.n++; S.v += .9; } }
  const target = clamp((S.n - 11) / 7, -1, 1);
  S.v += (target - S.tilt) * 26 * dt; S.v *= Math.exp(-3.4 * dt); S.tilt += S.v * dt;
}
function drawScale() {
  const c = sx, k = scaleK(), cx = W / 2; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); c.translate(cx, base); c.scale(k, k);
  const met = (x0, x1, a = '#5b2e15', b = '#E7A871', d = '#8a4d26') => { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(.25, b); g.addColorStop(.5, d); g.addColorStop(.8, '#C98A57'); g.addColorStop(1, '#3f1f0e'); return g; };
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(0, 2, 158, 7, 0, 0, 7); c.fill();
  const yL = -92 - S.tilt * 15, yR = -92 + S.tilt * 15;
  for (const [x, y] of [[-98, yL], [98, yR]]) { c.fillStyle = met(x - 6, x + 6); c.fillRect(x - 5, y + 8, 10, -y - 30); }
  // the opening on top: chat's balls rise out of it, arc to the pan, and later hop back in
  c.fillStyle = '#C98A57'; c.beginPath(); c.ellipse(0, -114, 17, 4.6, 0, 0, 7); c.fill(); c.fillStyle = '#120b07'; c.beginPath(); c.ellipse(0, -114, 14.5, 3.4, 0, 0, 7); c.fill();
  for (const f of S.fly) { const e = f.back ? 1 - f.t * f.t * (3 - 2 * f.t) : f.t * f.t * (3 - 2 * f.t), u = 1 - e, tx = 98 + slots[f.i][0], ty = yR + slots[f.i][1]; ball(c, 0, 2 * u * e * tx * .34 + e * e * tx, u * u * -100 + 2 * u * e * -222 + e * e * ty, 9.4); }
  // base bar and body
  c.fillStyle = met(-150, 150); c.beginPath(); c.roundRect(-150, -30, 300, 30, [15, 15, 5, 5]); c.fill();
  c.fillStyle = 'rgba(255,240,220,.5)'; c.fillRect(-138, -29, 276, 1.5);
  c.fillStyle = met(-52, 52, '#1d120c', '#5d3a24', '#2b1a10'); c.beginPath(); c.moveTo(-54, -14); c.bezierCurveTo(-48, -60, -44, -104, 0, -104); c.bezierCurveTo(44, -104, 48, -60, 54, -14); c.closePath(); c.fill();
  c.strokeStyle = '#C98A57'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = met(-17, 17); c.beginPath(); c.moveTo(-17, -114); c.ellipse(0, -114, 17, 4.6, 0, Math.PI, 0, true); c.lineTo(20, -98); c.quadraticCurveTo(0, -92, -20, -98); c.closePath(); c.fill();
  // dial
  c.fillStyle = met(-34, 34); c.beginPath(); c.arc(0, -62, 34, 0, 7); c.fill(); c.fillStyle = '#F6ECDD'; c.beginPath(); c.arc(0, -62, 29, 0, 7); c.fill();
  c.strokeStyle = '#6b3516'; c.lineWidth = 1.4; for (let i = -4; i <= 4; i++) { const a = -Math.PI / 2 + i * .27; c.beginPath(); c.moveTo(Math.cos(a) * 26, -56 + Math.sin(a) * 26 - 4); c.lineTo(Math.cos(a) * (i % 4 ? 22 : 18), -60 + Math.sin(a) * (i % 4 ? 22 : 18)); c.stroke(); }
  c.save(); c.translate(0, -52); c.rotate(S.tilt * .95); c.fillStyle = '#121516'; c.beginPath(); c.moveTo(-2.4, 5); c.lineTo(0, -28); c.lineTo(2.4, 5); c.fill(); c.beginPath(); c.arc(0, 0, 4.4, 0, 7); c.fill(); c.restore();
  // you: one big ball. chat: a pile of small ones
  ball(c, 1, -98, yL - 27, 29);
  for (let i = 0; i < S.n; i++) ball(c, 0, 98 + slots[i][0], yR + slots[i][1], 9.4);
  for (const [x, y] of [[-98, yL], [98, yR]]) { c.fillStyle = met(x - 62, x + 62); c.beginPath(); c.moveTo(x - 62, y - 3); c.lineTo(x + 62, y - 3); c.quadraticCurveTo(x + 44, y + 14, x, y + 14); c.quadraticCurveTo(x - 44, y + 14, x - 62, y - 3); c.fill(); c.fillStyle = 'rgba(255,240,220,.75)'; c.fillRect(x - 61, y - 3.5, 122, 1.6); }
  c.fillStyle = '#FFF3E2'; c.font = '600 16px "DM Sans",sans-serif'; c.textAlign = 'center'; c.shadowColor = '#3f1f0e'; c.shadowBlur = 5; c.fillText('You', -98, -9); c.fillText('Chat', 98, -9); c.shadowBlur = 0;
}

/* ---------- sample round ---------- */
const QS = [['Octopuses have three hearts.', 0, 'Two hearts pump blood to the gills and one pumps it to the rest of the body.', .62],
  ['The Great Wall of China is visible from the Moon with the naked eye.', 1, 'From the Moon it is far too narrow to make out.', .66],
  ['Sound travels faster in water than in air.', 0, 'It moves a little over four times faster in water.', .4]];
const jc = $('jars'), jx = jc.getContext('2d'), SECS = 15, COL = ['127,149,173', '183,105,53'];
let JW = 0, JH = 0, jars = [], balls = [], qi = 0, no = 3, score = [2, 1], left = SECS, pick = -1, open = true, drop = 0, cnt = [0, 0], pops = [];
let HEAD = 58, small = false;
function fitJars() { JW = jc.clientWidth; JH = jc.clientHeight; jc.width = JW * DPR; jc.height = JH * DPR; small = JW < 560;
  const g = small ? 10 : 20, w = (JW - g) / 2, top = 40; HEAD = small ? 60 : 40; jars = [0, w + g].map(x => ({ x, w, y: top, h: JH - top - 3 }));
  for (const b of balls) { const j = jars[b.k]; b.x = b.px = clamp(b.x, j.x + b.r, j.x + j.w - b.r); b.y = b.py = Math.min(b.y, j.y + j.h - b.r); } }
function add(k) { const j = jars[k], x = j.x + j.w * rnd(.2, .8); balls.push({ k, x, y: -14, px: x + rnd(-1, 1), py: -17, r: 11, p: Math.random() < .7 ? Math.random() * PICS.length | 0 : -1 }); cnt[k]++; }
// each ball keeps its own space: positions are corrected until nothing overlaps, and the lower ball holds its ground
function phys() {
  for (const k of [0, 1]) { const j = jars[k], L = balls.filter(b => b.k === k); if (!L.length) continue;
    const tr = clamp(Math.sqrt(j.w * (j.h - HEAD) * .52 / (Math.PI * L.length)), 8, 23), lo = j.x + 5, hi = j.x + j.w - 5, fl = j.y + j.h - 5;
    for (const b of L) { b.r += (tr - b.r) * .06; const vx = clamp((b.x - b.px) * .96, -7, 7), vy = clamp((b.y - b.py) * .985 + .3, -9, 9); b.px = b.x; b.py = b.y; b.x += Math.abs(vx) < .02 ? 0 : vx; b.y += vy; }
    L.sort((a, b) => b.y - a.y);
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < L.length; i++) { const a = L[i]; for (let n = i + 1; n < L.length; n++) { const b = L[n], dx = b.x - a.x, dy = b.y - a.y, s = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= s * s) continue;
        const d = Math.sqrt(d2) || .01, o = (s - d) / d, q = .5 - .3 * clamp(-dy / s, 0, 1); a.x -= dx * o * q; a.y -= dy * o * q; b.x += dx * o * (1 - q); b.y += dy * o * (1 - q); } }
      for (const b of L) { b.x = clamp(b.x, lo + b.r, hi - b.r); if (b.y > fl - b.r) { b.y = fl - b.r; b.px += (b.x - b.px) * .2; } } }
    for (const b of L) { const m = 6; b.px = b.x - clamp(b.x - b.px, -m, m); b.py = b.y - clamp(b.y - b.py, -m, 9); } }
  for (const p of pops) { p.x += p.vx; p.y += p.vy; p.vy += .15; p.a -= .028; } pops = pops.filter(p => p.a > 0);
}
// the answer bins from today's game: dark glass wells with a soft glow of their colour. Nothing is drawn over the balls.
function drawJars() {
  const c = jx, tot = cnt[0] + cnt[1]; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, JW, JH); c.textBaseline = 'alphabetic';
  jars.forEach((j, k) => {
    const right = !open && QS[qi][1] === k, wrong = !open && !right, rr = (i = 0) => { c.beginPath(); c.roundRect(j.x + i, j.y + i, j.w - i * 2, j.h - i * 2, 18); };
    c.save(); c.globalAlpha = wrong ? .4 : 1; rr(); c.fillStyle = 'rgba(6,8,9,.66)'; c.fill();
    let g = c.createLinearGradient(0, j.y, 0, j.y + j.h); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(.12, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(232,226,214,.04)'); c.fillStyle = g; c.fill();
    g = c.createRadialGradient(j.x + j.w / 2, j.y + j.h, 0, j.x + j.w / 2, j.y + j.h, Math.max(j.w, j.h) * .85); g.addColorStop(0, `rgba(${COL[k]},${right ? .5 : .28})`); g.addColorStop(1, `rgba(${COL[k]},0)`); c.fillStyle = g; c.fill();
    g = c.createLinearGradient(0, j.y, 0, j.y + j.h); g.addColorStop(0, 'rgba(245,239,230,.10)'); g.addColorStop(1, 'rgba(245,239,230,.34)'); rr(.75); c.lineWidth = right || pick === k ? 2.5 : 1.25; c.strokeStyle = right ? `rgb(${['169,188,208', '224,154,98'][k]})` : pick === k ? '#E7C39B' : g; c.stroke();
    ball(c, k, j.x + 25, j.y + 25, 12); c.textAlign = 'center'; c.fillStyle = '#121516'; c.font = '700 12px "DM Sans",sans-serif'; c.fillText(k + 1, j.x + 25, j.y + 29.5);
    c.textAlign = 'left'; c.fillStyle = '#F2E8DC'; c.font = '600 17px "DM Sans",sans-serif'; c.fillText(k ? 'Fake' : 'Fact', j.x + 46, j.y + 31);
    const pct = tot ? Math.round(cnt[0] / tot * 100) : 0, pt = (k ? 100 - pct : pct) + '%', tint = ['#A9BCD0', '#E09A62'][k];
    if (tot) { c.fillStyle = tint; if (small) { c.font = '600 17px "DM Sans",sans-serif'; c.fillText(pt, j.x + 46, j.y + 54); const w = c.measureText(pt).width; c.font = '500 14px "DM Sans",sans-serif'; c.fillStyle = '#C4BBAE'; c.fillText(cnt[k] + ' votes', j.x + 54 + w, j.y + 54); }
      else { c.textAlign = 'right'; c.font = '600 38px "DM Sans",sans-serif'; c.fillText(pt, j.x + j.w - 16, j.y + 44); c.font = '500 14px "DM Sans",sans-serif'; c.fillStyle = '#C4BBAE'; c.fillText(cnt[k] + ' votes', j.x + j.w - 16, j.y + 64); } }
    c.restore();
  });
  for (const b of balls) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(b.x, b.y + b.r * .5, b.r * .95, b.r * .6, 0, 0, 7); c.fill(); }
  for (const b of balls) vote(c, b);
  for (const p of pops) { c.globalAlpha = p.a; ball(c, p.k, p.x, p.y, p.r); } c.globalAlpha = 1;
}
const show = () => { $('sYou').textContent = score[0]; $('sChat').textContent = score[1]; $('secs').textContent = Math.ceil(left); $('clock').style.setProperty('--p', left / SECS); };
function start(fill) { const q = QS[qi]; balls = []; cnt = [0, 0]; pops = []; left = SECS; pick = -1; open = true; drop = 0; $('q').textContent = q[0]; $('rNo').textContent = `Round ${no} of 5`; $('note').textContent = 'Tap Fact or Fake before the clock runs out.';
  $('lampYou').classList.remove('on'); $('lampChat').classList.remove('on'); for (const k of [0, 1]) $('p' + k).className = '';
  if (fill) { for (let i = 0; i < 30; i++) { add(Math.random() < .55 ? 0 : 1); for (let s = 0; s < 14; s++) phys(); } for (let s = 0; s < 90; s++) phys(); left = 12; } show(); $('next').textContent = 'Reveal now'; }
function choose(k) { if (!open) return; pick = k; for (const i of [0, 1]) $('p' + i).className = i === k ? 'mine' : ''; $('note').textContent = `You picked ${k ? 'Fake' : 'Fact'}. Chat is still voting.`; left = Math.min(left, 4); show(); }
function reveal() { open = false; left = 0; const [, a, why] = QS[qi], chat = cnt[a] > cnt[1 - a], you = pick === a; if (you) score[0]++; if (chat) score[1]++;
  $('lampYou').classList.toggle('on', you); $('lampChat').classList.toggle('on', chat); $('p' + a).className = 'right'; $('p' + (1 - a)).className = 'wrong';
  $('note').textContent = `${a ? 'Fake' : 'Fact'}. ${why} ${you && chat ? 'You both got it.' : you ? 'Point to you.' : chat ? 'Point to chat.' : 'Nobody got it.'}`;
  if (!still) for (const b of balls) if (b.k !== a) for (let i = 0; i < 4; i++) pops.push({ k: b.k, x: b.x, y: b.y, vx: rnd(-3, 3), vy: rnd(-4, 1), a: 1, r: rnd(2, 4) });
  for (const b of balls) if (b.k === a) b.py = b.y + rnd(1, 5); balls = balls.filter(b => b.k === a); show(); $('next').textContent = no < 5 ? 'Next question' : 'Play again'; }
function tickRound(dt) { if (!open) return; left -= dt; drop -= dt; if (drop < 0 && balls.length < 60 && left > .8) { const [, a, , p] = QS[qi]; add(Math.random() < p ? a : 1 - a); drop = rnd(.08, .36); } if (left <= 0) reveal(); else show(); }
$('p0').onclick = () => choose(0); $('p1').onclick = () => choose(1);
$('next').onclick = () => { if (open) { reveal(); if (still) drawJars(); return; } qi = (qi + 1) % QS.length; if (++no > 5) { no = 1; score = [0, 0]; } start(still); if (still) drawJars(); };
addEventListener('keydown', e => { if (seen.jars && (e.key === '1' || e.key === '2')) choose(+e.key - 1); });

/* ---------- small set pieces ---------- */
function terrazzo() { const cv = $('terrazzo'), w = cv.clientWidth, h = cv.clientHeight, c = cv.getContext('2d'), d = Math.min(DPR, 1.5); cv.width = w * d; cv.height = h * d; c.scale(d, d); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, col = ['#B76935', '#8a4d26', '#7F95AD', '#2a2320', '#C9AE8E', '#fffaf0'];
  for (let i = w * h / 520; i > 0; i--) { const x = r() * w, y = r() * h, z = 2 + r() * r() * 11, n = 4 + (r() * 3 | 0), o = r() * 6; c.fillStyle = col[r() * col.length | 0]; c.beginPath(); for (let k = 0; k < n; k++) { const a = o + k / n * 6.283, q = z * (.6 + r() * .5); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * .8); } c.fill(); } }
function mosaic(cv = $('mosaic'), size = 0, lit = false) { const w = cv.clientWidth, h = cv.clientHeight, s = size || clamp(w / 118, 4.6, 11), nx = Math.ceil(w / s), ny = Math.round(h / s), gap = lit ? .7 : 1, t = document.createElement('canvas'), a = t.getContext('2d', { willReadFrequently: true }); t.width = nx * 4; t.height = ny * 4;
  let f = ny * 4 * (lit ? .74 : .62); a.textAlign = 'center'; a.textBaseline = 'alphabetic'; a.font = `700 ${f}px "DM Sans",sans-serif`; f *= Math.min(1, nx * 4 * (lit ? .9 : .8) / a.measureText('MIZAVO').width); a.font = `700 ${f}px "DM Sans",sans-serif`; a.fillText('MIZAVO', nx * 2, ny * 2 + f * .35);
  const D = a.getImageData(0, 0, t.width, t.height).data, c = cv.getContext('2d'); cv.width = w * DPR; cv.height = h * DPR; c.scale(DPR, DPR); c.fillStyle = '#17120e'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let on = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) on += D[((y * 4 + j) * t.width + x * 4 + i) * 4 + 3]; on = on / 4080 > .5; const e = Math.min(y, ny - 1 - y), z = Math.random();
    c.fillStyle = on ? ['#7a3f1c', '#8f4f27', '#A8622F'][z * 3 | 0] : e === 1 || e === 3 ? '#1b1512' : e === 2 ? ((x & 1) ? '#7F95AD' : '#E8DCCB') : ['#E8DCCB', '#DDCDB8', '#EFE5D6', '#D3C1AA'][z * 4 | 0]; c.beginPath(); c.roundRect(x * s + gap / 2, y * s + gap / 2, s - gap, s - gap, s * .16); c.fill(); }
  if (lit) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(20,10,4,.5)'); g.addColorStop(.3, 'rgba(20,10,4,.04)'); g.addColorStop(1, 'rgba(20,10,4,.2)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  const g = c.createRadialGradient(w / 2, h * .4, 0, w / 2, h * .4, w * .62); g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, `rgba(20,10,4,${lit ? .4 : .62})`); c.fillStyle = g; c.fillRect(0, 0, w, h); }
$('holes').innerHTML = [1, 1, 0, 1, 1, 1, 1, 0, 1, 1].map(b => `<i class="${b ? 'b' : ''}"></i>`).join('');
{ const cs = ['bB', 'bO'], out = ['<ellipse cx="100" cy="187" rx="72" ry="5" fill="#000" opacity=".5"/>']; let i = 0;
  [[172, 4, 0], [148, 3, 15], [124, 4, 0], [100, 3, 15]].forEach(([y, n, o]) => { for (let k = 0; k < n; k++, i++) { const x = 58 + o + k * 28, m = i % 4; out.push(`<circle cx="${x}" cy="${y - 4}" r="14" fill="url(#${cs[i % 2]})"/>`); if (m === 1) out.push(`<path d="M${x - 13} ${y - 8}h26v7h-26z" fill="#F2E8DC"/>`); if (m === 2) out.push(`<g fill="#F2E8DC"><circle cx="${x - 5}" cy="${y - 7}" r="3"/><circle cx="${x + 5}" cy="${y - 2}" r="3"/><circle cx="${x - 2}" cy="${y + 4}" r="2.4"/></g>`); if (m === 3) out.push(`<path d="M${x} ${y - 13}l2.6 6 6.4.5-5 4 1.6 6.3L${x} ${y + 1}l-5.6 2.8 1.6-6.3-5-4 6.4-.5z" fill="#E7C39B"/>`); } });
  out.push('<path d="M38 62h124v106a18 18 0 0 1-18 18H56a18 18 0 0 1-18-18z" fill="url(#cloche)" stroke="#F2E8DC" stroke-opacity=".5" stroke-width="2"/>' + Array.from({ length: 8 }, (_, i) => `<path d="M${51 + i * 14} 64v120" stroke="#fff" stroke-opacity=".16" stroke-width="2"/>`).join('') + '<rect x="34" y="42" width="132" height="20" rx="6" fill="url(#tinO)"/><circle cx="100" cy="34" r="10" fill="url(#bO)"/>'); $('skinJar').innerHTML = out.join(''); }


/* ---------- run ---------- */
const seen = { hero: true, jars: false }, io = new IntersectionObserver(es => es.forEach(e => seen[e.target === hero ? 'hero' : 'jars'] = e.isIntersecting), { threshold: 0 }); io.observe(hero); io.observe(jc);
let lw = 0; function layout(force) { materials(); if (!force && lw === innerWidth && H === hero.clientHeight) return; lw = innerWidth; fitHero(); fitJars(); terrazzo(); mosaic(); paint(); }
let clock = 6, last = 0, gt = 0, gd = Math.min(DPR, 1.75), slow = 0;
function paint() { if (glass) glass(W, wH, gd, clock); drawScale(); drawJars(); }
function frame(t) { requestAnimationFrame(frame); const real = (t - last) / 1000, dt = Math.min(.05, real); last = t;
  if (seen.hero) { clock += dt; tickScale(dt); drawScale(); if (glass && t - gt > 31) { gt = t; glass(W, wH, gd, clock); if (real > .045 && real < .5 && ++slow > 25 && gd > .8) { gd *= .75; slow = 0; } } }
  if (seen.jars) { tickRound(dt); phys(); drawJars(); } }
layout(true); start(true); paint();
if (document.fonts) document.fonts.ready.then(() => layout(true));
const ro = new ResizeObserver(() => layout()); ro.observe(document.body);
if (still) { S.n = 11; paint(); } else requestAnimationFrame(frame);
}
