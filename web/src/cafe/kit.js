/* Mizavo café: what the homepage and the game screen share. Materials (WebGL), balls, sample pictures and the counter scale. */
export const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DPR = Math.min(2, devicePixelRatio || 1), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
export const GLASS = COMMON + `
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

export function program(cv, frag, opt) {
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
export function materials() {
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
export const BALL = [sprite('#F1F7FC', '#8AA2BC', '#2f3c4a'), sprite('#FFE0C2', '#C9743C', '#4d2510'), sprite('#EFFAF1', '#93B99F', '#2f4636'), sprite('#F6F1FF', '#AC9DCE', '#3b3352'), sprite('#FFFFFF', '#E6DACA', '#7d6b59')]; // blue, copper, sage, lilac, cream;
export const ball = (x, k, px, py, r) => x.drawImage(BALL[k], px - r, py - r, r * 2, r * 2);

// sample profile pictures, drawn here; the real game shows each viewer's own Twitch picture, ringed in the answer's color
export const PICS = [
  ['#E7C39B', x => { x.fillStyle = '#2b2320'; x.beginPath(); x.moveTo(30, 62); x.lineTo(34, 22); x.lineTo(56, 40); x.lineTo(74, 40); x.lineTo(96, 22); x.lineTo(98, 62); x.arc(64, 72, 36, -.2, 3.4); x.fill(); x.fillStyle = '#E9D98A'; for (const a of [50, 78]) { x.beginPath(); x.ellipse(a, 68, 6, 8, 0, 0, 7); x.fill(); } }],
  ['#4c6078', x => { x.fillStyle = '#F2E8DC'; x.beginPath(); x.moveTo(34, 104); x.lineTo(34, 58); x.arc(64, 56, 30, Math.PI, 0); x.lineTo(94, 104); x.lineTo(79, 92); x.lineTo(64, 104); x.lineTo(49, 92); x.fill(); x.fillStyle = '#1c2229'; for (const a of [53, 75]) { x.beginPath(); x.arc(a, 58, 5.5, 0, 7); x.fill(); } }],
  ['#8FB39A', x => { x.fillStyle = '#3a2418'; x.beginPath(); x.arc(64, 48, 26, 0, 7); x.fill(); x.fillStyle = '#C98A5E'; x.beginPath(); x.arc(64, 56, 20, 0, 7); x.fill(); x.fillStyle = '#7a3f1c'; x.beginPath(); x.ellipse(64, 116, 40, 34, 0, 0, 7); x.fill(); x.strokeStyle = '#121516'; x.lineWidth = 7; x.beginPath(); x.arc(64, 50, 29, Math.PI, 0); x.stroke(); x.fillStyle = '#121516'; x.fillRect(30, 46, 11, 22); x.fillRect(87, 46, 11, 22); }],
  ['#D9826E', x => { x.fillStyle = '#FBE3B8'; x.beginPath(); x.arc(64, 60, 24, 0, 7); x.fill(); x.fillStyle = '#4b3550'; x.fillRect(0, 74, 128, 54); x.fillStyle = '#FBE3B8'; for (const [w, y] of [[36, 82], [24, 92], [13, 102]]) x.fillRect(64 - w / 2, y, w, 4); }],
  ['#A99BC9', x => { x.fillStyle = '#E4E0EA'; x.beginPath(); x.roundRect(34, 42, 60, 48, 12); x.fill(); x.fillRect(61, 26, 6, 18); x.beginPath(); x.arc(64, 25, 7, 0, 7); x.fill(); x.fillStyle = '#2a2436'; x.beginPath(); x.roundRect(42, 52, 44, 20, 9); x.fill(); x.fillStyle = '#8FE0D0'; for (const a of [53, 75]) { x.beginPath(); x.arc(a, 62, 5, 0, 7); x.fill(); } }],
  ['#F2E8DC', x => { x.fillStyle = '#B5432F'; x.beginPath(); x.arc(64, 62, 36, Math.PI, 0); x.closePath(); x.fill(); x.fillStyle = '#fff6ea'; for (const [a, b, q] of [[50, 48, 7], [74, 42, 6], [84, 55, 4]]) { x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); } x.fillStyle = '#D9C3A4'; x.beginPath(); x.roundRect(50, 62, 28, 38, 10); x.fill(); }]
].map(([bg, art]) => [0, 1, 2, 3, 4].map(k => { const s = document.createElement('canvas'); s.width = s.height = 128; const x = s.getContext('2d'); x.save(); x.beginPath(); x.arc(64, 64, 60, 0, 7); x.clip(); x.fillStyle = bg; x.fillRect(0, 0, 128, 128); art(x);
  let g = x.createRadialGradient(44, 34, 2, 44, 34, 46); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); g = x.createRadialGradient(56, 50, 36, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.restore();
  x.strokeStyle = ['#9DB5CE', '#D9824A', '#A3CBB0', '#BCADDE', '#F2E8DC'][k]; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 59, 0, 7); x.stroke(); return s; }));
export const vote = (x, b) => b.p < 0 ? ball(x, b.k, b.x, b.y, b.r) : x.drawImage(PICS[b.p][b.k], b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);

/* ---------- counter scale ---------- */
export const slots = []; for (let row = 0, n = 6; n > 2; n--, row++) for (let i = 0; i < n; i++) slots.push([(i - (n - 1) / 2) * 17.4, -9 - row * 15]);
/** The counter scale, standing at (cx, base). S.tilt from -1 (you are heavier) to 1 (chat is heavier). */
export function drawScale(c, S, W, H, cx, base, k) {
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H); c.translate(cx, base); c.scale(k, k);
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

