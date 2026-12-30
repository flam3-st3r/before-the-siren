'use strict';
/* People: sculpted skin, clothes, hair and hands on one skeleton, posed with simple IK.
   Rest pose stands at the origin facing +z, arms 45 degrees down. Units are metres. */
const HEAD = 1.655, K7 = Math.SQRT1_2;
const JOINT = { hips: [0, .96, 0], spine: [0, 1.07, -.005], chest: [0, 1.24, -.015], neck: [0, 1.465, -.025], head: [0, 1.55, -.012], jaw: [0, 1.632, .004] };
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head' };
for (const [n, s] of [['L', 1], ['R', -1]]) {
  Object.assign(JOINT, { ['up' + n]: [s * .178, 1.405, -.02], ['fo' + n]: [s * (.178 + .275 * K7), 1.405 - .275 * K7, -.02], ['ha' + n]: [s * (.178 + .525 * K7), 1.405 - .525 * K7, -.02], ['th' + n]: [s * .095, .93, 0], ['sh' + n]: [s * .105, .5, .012], ['ft' + n]: [s * .11, .09, -.01] });
  Object.assign(PARENT, { ['up' + n]: 'chest', ['fo' + n]: 'up' + n, ['ha' + n]: 'fo' + n, ['th' + n]: 'hips', ['sh' + n]: 'th' + n, ['ft' + n]: 'sh' + n });
}
const BONES = Object.keys(JOINT), BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const armDir = s => V(s * K7, -K7, 0), palmN = s => V(-s * K7, -K7, 0);

/* ---------- hands ---------- */
const GRIPS = { open: { f: [.06, .1, .08], t: 0 }, relaxed: { f: [.35, .42, .3], t: .25 }, clutch: { f: [.5, .62, .4], t: .35 }, hold: { f: [1.1, 1.35, .8], t: .85 }, fist: { f: [1.5, 1.62, 1.05], t: 1 } };
function handShapes(M, side, grip) {
  const G = GRIPS[grip], L = [], put = (f, k) => L.push(U(SD.at(M, f), k));
  put(SD.box([0, .046, 0], [.039, .044, .0135], .0125), .012); put(SD.cap([0, -.03, 0], [0, .02, 0], .0255, .024), .03);
  put(SD.ell([side * .023, .032, .011], [.017, .032, .014]), .014); put(SD.ell([-side * .024, .034, .009], [.013, .034, .012]), .012);
  const B = [[.0295, .087, [.042, .026, .021], .0092], [.0098, .092, [.047, .03, .022], .0095], [-.0098, .089, [.043, .027, .021], .009], [-.0285, .081, [.034, .021, .019], .0079]];
  B.forEach(([x, y, l, r], i) => {
    let a = 0, p = [side * x, y, 0], sp = side * (1.5 - i) * .045 * (1 - G.t * .8);
    l.forEach((q, j) => { a += G.f[j] * (1 + i * .05); const n = [p[0] + sp * q, p[1] + Math.cos(a) * q, p[2] + Math.sin(a) * q]; put(SD.cap(p, n, r * (1 - j * .09), r * (1 - (j + 1) * .09)), j ? .003 : .007); p = n; });
  });
  const T0 = [[.03, .016, .006], [.052, .045, .014], [.062, .073, .02], [.066, .097, .02]], T1 = [[.03, .016, .008], [.044, .043, .03], [.03, .068, .047], [.008, .076, .05]];
  const T = T0.map((p, i) => p.map((c, j) => lerp(c, T1[i][j], G.t) * (j ? 1 : side)));
  put(SD.cap(T[0], T[1], .0135, .0118), .012); put(SD.cap(T[1], T[2], .0118, .0104), .004); put(SD.cap(T[2], T[3], .0104, .0086), .003);
  return L;
}

/* ---------- body shapes, g = clothing thickness ---------- */
const mir = f => [1, -1].map(f);
function torso(P, g) {
  const b = P.build || 1, L = [U(SD.ell([0, 1.27, -.012], [.147 * b + g, .185 + g, .099 * b + g]), .05), U(SD.cap([-.13, 1.398, -.024], [.13, 1.398, -.024], .049 + g), .075),
    U(SD.ell([0, 1.08, .002], [.13 * b + g, .15 + g, .093 * b + g]), .08), U(SD.ell([0, .955, -.006], [.156 * b + g, .115 + g, .106 * b + g]), .07)];
  mir(s => { L.push(U(SD.ell(P.fem ? [s * .066, 1.283, .064] : [s * .068, 1.32, .044], P.fem ? [.06 + g, .058 + g, .05 + g] : [.074 + g, .056 + g, .044 + g]), .045), U(SD.cap([s * .13, 1.425, -.028], [s * .03, 1.5, -.032], .026 + g, .04 + g * .5), .06)); });
  return L;
}
const armPart = (s, t0, t1, r0, r1, k) => U(SD.cap([s * (.178 + t0 * K7), 1.405 - t0 * K7, -.02], [s * (.178 + t1 * K7), 1.405 - t1 * K7, -.02], r0, r1), k);
const sleeve = (P, s, g) => (f => [U(SD.sph([s * .172, 1.396, -.02], .054 * f + g), .06), armPart(s, 0, .275, .047 * f + g, .038 * f + g, .04), armPart(s, .275, .5, .039 * f + g, .028 + g * 1.05, .03)])(P.fem ? .84 : 1);
const alongArm = (x, y) => (Math.abs(x) - .178 - (y - 1.405)) * K7;
function legs(P, g) {
  const b = P.build || 1, L = [U(SD.ell([0, .955, -.006], [.157 * b + g, .115 + g, .107 * b + g]), .06)];
  mir(s => L.push(U(SD.sph([s * .068, .915, -.045], .083 * b + g), .05), U(SD.cap([s * .094, .9, .002], [s * .105, .5, .012], .082 * b + g, .056 + g), .03), U(SD.cap([s * .105, .5, .012], [s * .11, .06, -.006], .054 + g, .043 + g * 1.4), .03), U(SD.ell([s * .108, .36, -.02], [.05 + g, .12, .052 + g]), .04)));
  return L;
}
function headShapes(P) {
  const j = P.jaw || 1, H = HEAD, L = [], u = (f, k) => L.push(U(f, k)), at = (x, y, z) => [x, H + y, z];
  u(SD.ell(at(0, .034, -.012), [.0735, .083, .094]), .03); u(SD.ell(at(0, -.025, .021), [.0595 * j, .085, .067]), .035);
  const cy = P.fem ? -.0925 : -.098;
  mir(s => { u(SD.cap(at(s * .044 * j, -.046, .012), at(s * .011 * j, cy, .061), P.fem ? .015 : .017, P.fem ? .0145 : .0165), .03); u(SD.ell(at(s * .038, -.022, .055), [.022, .019, .0185]), .03); });
  u(SD.sph(at(0, cy, .0635), .0158 * j), .022); u(SD.cap(at(-.03, .0235, .0745), at(.03, .0235, .0745), .0105), .024);
  mir(s => L.push(CUT(SD.ell(at(s * .031, .003, .097), [.0195, .0135, .0262]), .016)));
  const n = P.nose || 1;
  u(SD.cap(at(0, .012, .0815), at(0, -.026, .0985), .0066, .0088 * n), .016); u(SD.sph(at(0, -.0305, .0995), .0094 * n), .015); mir(s => u(SD.sph(at(s * .0108 * n, -.0335, .09), .0074 * n), .012));
  mir(s => L.push(CUT(SD.ell(at(s * .0058, -.0415, .0965), [.0034, .0042, .0052]), .002)));
  const l = P.lip || 1;
  u(SD.ell(at(0, -.0568, .0835), [.0215, .0052 * l, .0078]), .008); mir(s => u(SD.ell(at(s * .0065, -.0563, .0846), [.008, .0042 * l, .006]), .005)); u(SD.ell(at(0, -.0678, .0815), [.0185, .006 * l, .0082]), .009);
  L.push(CUT(SD.ell(at(0, -.0624, .083), [.0225, .0017, .022]), .0025));
  mir(s => { u(SD.sph(at(s * .0315, .003, .0655), .0139), .0035); L.push(CUT(SD.ell(at(s * .0318, .0026, .084), [.0129, .0054, .021]), .0016)); });
  mir(s => { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.18, s * -.32, s * -.12)).setPosition(s * .0745, H - .004, -.006); u(SD.at(M, SD.ell([0, 0, 0], [.0085, .031, .0185])), .008); L.push(CUT(SD.at(M, SD.ell([s * .009, .004, .002], [.0062, .021, .0115])), .005)); });
  u(SD.cap([0, 1.44, -.036], [0, 1.585, -.014], P.fem ? .045 : .053, P.fem ? .043 : .05), .034);
  return L;
}
const neckBase = P => [U(SD.cap([-.1, 1.4, -.024], [.1, 1.4, -.024], .046), .06), ...mir(s => U(SD.cap([s * .13, 1.42, -.028], [s * .03, 1.5, -.032], .024, .038), .06)), U(SD.ell([0, 1.33, -.01], [.12, .11, .088]), .05)];

function hairShapes(P) {
  const H = HEAD, st = P.hair, L = [], at = (x, y, z) => [x, H + y, z], thick = { crop: .008, short: .014, curly: .024, bob: .017, bun: .0065, pony: .0065 }[st];
  L.push(U(SD.ell(at(0, .036, -.014), [.0745 + thick, .084 + thick, .0945 + thick]), .02));
  if (st === 'short') L.push(U(SD.ell(at(.012, .1, .036), [.055, .026, .052]), .03));
  if (st === 'bob') mir(s => L.push(U(SD.cap(at(s * .066, .0, -.03), at(s * .07, -.115, -.03), .03, .034), .04), U(SD.cap(at(s * .03, -.02, -.075), at(s * .035, -.12, -.07), .042, .04), .04)));
  if (st === 'bun') L.push(U(SD.sph(at(0, .078, -.118), .042), .012));
  if (st === 'pony') { const p = [at(0, .05, -.1), at(0, .035, -.15), at(0, -.05, -.165), at(.008, -.15, -.145), at(.012, -.21, -.125)], r = [.022, .03, .034, .026, .008]; for (let i = 0; i < 4; i++) L.push(U(SD.cap(p[i], p[i + 1], r[i], r[i + 1]), .012)); }
  const low = st === 'bob' ? -.15 : -.062, line = (x, y, z) => { y -= H; const lim = lerp(low, .006, sstep(-.045, .012, z)); return (lim - y) * .8; };
  if (st !== 'pony') L.push(KEEP(line, .012)); else L.push(KEEP((x, y, z) => z < -.1 ? -1 : line(x, y, z), .012));
  L.push(CUT(SD.ell(at(0, -.028, .088), [st === 'bob' ? .062 : .0685, st === 'curly' ? .088 : st === 'bob' ? .092 : .099, .07]), .009));
  if (st !== 'bob' && st !== 'curly') mir(s => L.push(CUT(SD.ell(at(s * .083, -.012, -.004), [.02, .03, .024]), .008)));
  L.push(ADD(st === 'curly' ? (x, y, z) => .006 * noise3(x * 62, y * 62, z * 62) + .003 * noise3(x * 130, y * 130, z * 130) : st === 'pony' || st === 'bun' ? (x, y, z) => (z > -.1 ? .0017 * noise3(x * 210, (y - z * .6) * 120, 3) : .002 * noise3(x * 190, y * 20, z * 190)) + .001 * noise3(x * 50, y * 40, z * 20) : (x, y, z) => .0022 * noise3(x * 150, y * 26, z * 150) + .0016 * noise3(x * 40, y * 18, z * 40)));
  return L;
}

/* ---------- skin weights ---------- */
function weights(x, y, z, isHead) {
  const s = x >= 0 ? 1 : -1, ax = Math.abs(x), px = ax - .178, py = y - 1.405, pr = (px - py) * K7, pe = Math.sqrt((px + py) * (px + py) * .5 + (z + .02) * (z + .02)), w = {};
  const wa = ax > .25 && pr > .1 ? 1 : sstep(-.055, .06, pr) * sstep(.112, .07, pe), n = s > 0 ? 'L' : 'R';
  if (wa > 0 && !isHead) { const f = sstep(.225, .325, pr), h = sstep(.5, .545, pr); w['up' + n] = wa * (1 - f); w['fo' + n] = wa * f * (1 - h); w['ha' + n] = wa * f * h; }
  let r = isHead ? 1 : 1 - wa;
  const wl = sstep(1.0, .85, y - Math.max(0, z) * .25) * r;
  if (wl > 0) { const lr = y > .78 ? sstep(-.022, .022, x) : (x > 0 ? 1 : 0), k = sstep(.56, .44, y), a = sstep(.115, .07, y); for (const [m, q] of [['L', lr], ['R', 1 - lr]]) if (q > 0) { w['th' + m] = wl * q * (1 - k); w['sh' + m] = wl * q * k * (1 - a); w['ft' + m] = wl * q * k * a; } }
  r -= wl;
  if (r > 0) {
    const a = sstep(.99, 1.13, y), b = sstep(1.13, 1.28, y), c = sstep(1.435, 1.5, y), d = sstep(1.5, 1.565, y);
    w.hips = r * (1 - a); w.spine = r * a * (1 - b); w.chest = r * b * (1 - c); w.neck = r * c * (1 - d); let h = r * d;
    if (isHead) { const hy = y - HEAD, t = .0008 + .03 * sstep(.017, .05, ax), jw = sstep(-.0624 + t, -.0624 - t, hy) * sstep(-.005, .05, z) * sstep(-.135, -.105, hy); w.jaw = h * jw; h *= 1 - jw; }
    w.head = h;
  }
  return w;
}
function skinGeo(g, isHead) {
  const p = g.attributes.position.array, n = p.length / 3, I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const e = Object.entries(weights(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], isHead)).filter(q => q[1] > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((a, q) => a + q[1], 0) || 1;
    e.forEach((q, j) => { I[i * 4 + j] = BI[q[0]]; W[i * 4 + j] = q[1] / t; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g;
}

/* ---------- character materials ---------- */
const GL_NOISE = `varying vec3 vRest; uniform float uHives,uPallor,uCyan,uBloodR,uSwell; uniform vec3 uWound; float gH=0.,gR=0.;
float hs(vec3 p){ivec3 q=ivec3(p);uint n=uint(q.x)*1597334673u^uint(q.y)*3812015801u^uint(q.z)*2798796415u;n=(n^(n>>15))*2246822519u;n^=n>>13;return float(n&0xffffffu)/16777215.;}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumpy(vec3 N,vec3 P,float h){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}\n`;
const GL_COLOR = {
  skin: `{vec3 p=vRest-vec3(0.,${HEAD},0.);float ax=abs(p.x),hd=step(-.13,p.y);vec3 c=diffuseColor.rgb;float n1=ns(vRest*46.),n2=ns(vRest*210.),n3=ns(vRest*700.);
   vec3 b1=(vec3(ax,p.yz)-vec3(.043,-.026,.07))/.028,b2=(p-vec3(0.,-.031,.104))/.02;float bl=hd*(exp(-dot(b1,b1))*.3+exp(-dot(b2,b2))*.25);
   c=mix(c,c*vec3(1.1,.74,.7),clamp(bl+.16*(n1-.4),0.,1.));c*=.94+.1*n2;
   vec2 e=vec2((ax-.0318)/.0215,(p.y-.002)/.0155);c*=1.-.2*hd*step(.03,p.z)*exp(-dot(e,e));
   float up=step(-.0624,p.y);vec2 q=vec2(ax/.0248,(p.y+.0624)/mix(.0118,.0102-.0022*exp(-ax*ax/.00002),up));float lp=hd*step(.05,p.z)*(1.-smoothstep(.7,1.04,length(q)));
   vec3 lc=mix(c*vec3(1.0,.6,.58),vec3(dot(c,vec3(.33)))*vec3(.62,.68,1.),uCyan);c=mix(c,lc,lp*.85);
   float ins=hd*step(ax,.0215)*(1.-smoothstep(.0011,.0026,abs(p.y+.0624)))*step(.03,p.z)*step(p.z,.0885);c=mix(c,vec3(.05,.008,.008),ins);
   vec2 l=vec2((ax-.0318)/.0129,(p.y-.0026)/.0054);float ll=length(l);float la=hd*step(.055,p.z)*smoothstep(1.32,1.06,ll)*mix(.35,.95,smoothstep(-.001,.004,p.y));c=mix(c,vec3(.035,.02,.016),la);
   float w=.55*ns(vRest*58.)+.45*ns(vRest*23.+4.);float hv=smoothstep(.55,.63,w+.1*(uHives-1.))*min(1.,uHives*1.6);c=mix(c,c*vec3(1.22,.55,.5)+vec3(.05,0.,0.),hv*.8);
   c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.1,1.04,.98),uPallor*.5);c=mix(c,c*vec3(.72,.76,1.02),uCyan*.75*hd);
   diffuseColor.rgb=c;gH=n3*.00012+n2*.00016+hv*.0012;gR=.54+.12*n2-lp*.2-uPallor*.16-la*.1;}`,
  cloth: `{vec3 c=diffuseColor.rgb;float fd=1.-smoothstep(.35,1.3,length(fwidth(vRest))*420.);float n=ns(vRest*9.),m=ns(vRest*320.);c*=.9+.14*n+.12*(m-.5)*fd;
   float kn=sin(vRest.x*1500.+vRest.z*1500.)*sin(vRest.y*1100.);gH=(m*.0003+kn*.00005)*fd;gR=.9;STYLE BLOOD diffuseColor.rgb=c;}`,
  denim: `{vec3 c=diffuseColor.rgb;float fd=1.-smoothstep(.35,1.3,length(fwidth(vRest))*520.);float n=ns(vRest*vec3(16.,7.,16.)),m=ns(vRest*vec3(620.,120.,620.)),tw=sin((vRest.x+vRest.y+vRest.z)*2100.);
   float worn=smoothstep(.02,.1,vRest.z)*smoothstep(.95,.7,vRest.y)*smoothstep(.2,.5,vRest.y);c=mix(c,c*1.55+.03,worn*.4*n+.12*(m-.3)*fd);gH=(tw*.00022+m*.0002)*fd;gR=.86;BLOOD diffuseColor.rgb=c;}`,
  hair: `{vec3 c=diffuseColor.rgb;float n=ns(vec3(vRest.xz*520.,vRest.y*34.)),m=ns(vRest*vec3(60.,14.,60.));c*=.55+.7*n+.25*m;diffuseColor.rgb=c;gH=n*.0011;gR=.42+.25*n;}`,
  shoe: `{vec3 c=diffuseColor.rgb;float s=1.-smoothstep(.026,.029,vRest.y);c=mix(c,vec3(.78,.77,.74),s);float lc=step(abs(abs(vRest.x)-.115),.02)*step(.05,vRest.z)*step(vRest.z,.12)*step(.45,sin(vRest.z*420.));c=mix(c,vec3(.85),lc*(1.-s));diffuseColor.rgb=c;gR=.55;gH=ns(vRest*260.)*.0002+lc*.001;}`
};
const GL_STYLE = {
  shirt: `{float pl=1.-smoothstep(.0008,.002,abs(abs(vRest.x)-.016));float f=step(.05,vRest.z);c*=1.-.22*pl*f;gH+=(1.-smoothstep(.015,.017,abs(vRest.x)))*f*.0009;vec2 b=vec2(vRest.x,mod(vRest.y,.088)-.044);float bt=(1.-smoothstep(.0044,.0054,length(b)))*f;c=mix(c,vec3(.75,.73,.68),bt);gR=mix(gR,.35,bt);gH+=bt*.0012;}`,
  vest: `{float al=(abs(vRest.x)-.178-(vRest.y-1.405))*.7071;float arm=step(.03,al)*step(.2,abs(vRest.x));vec3 v=vec3(.95,.25,.02);float s1=step(abs(vRest.y-1.12),.026)+step(abs(abs(vRest.x)-.1),.022)*step(1.12,vRest.y);s1=min(s1,1.);v=mix(v,vec3(.72,.74,.74),s1);arm=max(arm,step(1.462,vRest.y)*step(length(vRest.xz+vec2(0.,.024)),.098));c=mix(v*(.92+.12*n),c,arm);gR=mix(mix(.75,.3,s1),gR,arm);}`,
  apron: `{float a=step(.03,vRest.z)*step(vRest.y,1.3-.06*smoothstep(.06,.12,abs(vRest.x)))*step(abs(vRest.x),mix(.17,.09,smoothstep(1.08,1.2,vRest.y)));c=mix(c,vec3(.022,.024,.028)*(1.+.5*n),a);gH+=a*.0014;}`,
  hoodie: `{float r=1.-smoothstep(.0,.004,abs(vRest.y-.925));float rib=step(vRest.y,.925);c*=1.-.2*r;gH+=rib*.0008*sin(vRest.x*900.);}`
};
const GL_BLOOD = `{float r=ns(vRest*55.)*.6+ns(vRest*140.)*.4;float bd=length((vRest-uWound)*vec3(1.,.72,1.))+(r-.5)*.045;float wet=uBloodR>.001?1.-smoothstep(uBloodR*.8,uBloodR,bd):0.;c=mix(c,vec3(.115,.0025,.004)*(.8+.5*r),wet*.95);gR=mix(gR,.2,wet);gH*=1.-wet*.7;
  vec2 g=(vRest.xy-uWound.xy)/vec2(.034,.011);float tr=uBloodR>.001&&vRest.z>-.02?1.-smoothstep(.75,1.15,length(g)+(r-.5)*.7):0.;c=mix(c,vec3(.03,.0006,.001),tr);gH-=tr*.004;}`;
const lite = s => !LITE ? s : s.replace('n3=ns(vRest*700.)', 'n3=.5').replace('m=ns(vRest*320.)', 'm=.5').replace('float kn=sin(vRest.x*1500.+vRest.z*1500.)*sin(vRest.y*1100.)', 'float kn=0.').replace('m=ns(vRest*vec3(620.,120.,620.)),tw=sin((vRest.x+vRest.y+vRest.z)*2100.)', 'm=.5,tw=0.');
function charMat(kind, color, Un, style = '', side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .8, vertexColors: true, side });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, Un);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uBreath,uSwell;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=position;{vec3 q=(position-vec3(0.,1.2,.04))/vec3(.2,.2,.15);transformed+=normal*uBreath*exp(-dot(q,q)*1.4);
      vec3 f=vec3(abs(position.x),position.y-${HEAD},position.z);vec3 a=(f-vec3(0.,-.0625,.086))/vec3(.027,.014,.02),b=(f-vec3(.032,.006,.08))/vec3(.02,.014,.02),d=(f-vec3(.043,-.045,.05))/vec3(.03,.035,.035);transformed+=normal*uSwell*(.0042*exp(-dot(a,a))+.003*exp(-dot(b,b))+.005*exp(-dot(d,d)));}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL_NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + lite(GL_COLOR[kind]).replace('STYLE', GL_STYLE[style] || '').replace('BLOOD', GL_BLOOD))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.08,1.);').replace('#include <normal_fragment_maps>', 'normal=bumpy(normal,-vViewPosition,gH);');
  };
  m.customProgramCacheKey = () => kind + style; return m;
}

/* ---------- the person ---------- */
class Person {
  constructor(P) {
    this.P = P; this.name = P.name; this.obj = new THREE.Group(); this.bones = {}; this.t = rnd(10); this.poses = {};
    this.U = { uHives: { value: 0 }, uPallor: { value: 0 }, uCyan: { value: 0 }, uBloodR: { value: 0 }, uWound: { value: V(0, -9, 0) }, uBreath: { value: 0 }, uSwell: { value: 0 } };
    for (const b of BONES) { const o = new THREE.Bone(), q = PARENT[b]; o.name = b; const p = JOINT[b], r = q ? JOINT[q] : [0, 0, 0]; o.position.set(p[0] - r[0], p[1] - r[1], p[2] - r[2]); (q ? this.bones[q] : this.obj).add(o); this.bones[b] = o; }
    this.obj.updateMatrixWorld(true); this.skel = new THREE.Skeleton(BONES.map(b => this.bones[b]));
    this.breathRate = .27; this.breathAmp = .006; this.wheeze = 0; this.jaw = 0; this.look = null; this.worry = 0; this.eyesClosed = 0; this.shake = 0; this.nod = 0;
    this.anchors = {
      back: ['chest', [0, 1.325, -.125], [0, 0, -1]], belly: ['spine', [0, 1.1, .115], [0, 0, 1]], mouth: ['head', [0, HEAD - .062, .1], [0, 0, 1]], face: ['head', [0, HEAD - .02, .09], [0, 0, 1]],
      shoulderL: ['chest', [.19, 1.45, 0], [.5, .8, 0]], shoulderR: ['chest', [-.19, 1.45, 0], [-.5, .8, 0]], breast: ['chest', [0, 1.33, .1], [0, 0, 1]],
      thighL: ['thL', [.2, .715, .01], [1, 0, 0]], thighR: ['thR', [-.2, .715, .01], [-1, 0, 0]], wristL: ['haL', JOINT.haL, [0, 0, 1]], wristR: ['haR', JOINT.haR, [0, 0, 1]], feet: ['ftR', [-.02, .05, 0], [0, -1, 0]]
    };
  }
  add(geo, mat, isHead = false) { const m = new THREE.SkinnedMesh(skinGeo(geo, isHead), mat); m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.obj.add(m); return m; }
  onBone(b, m, x, y, z) { m.position.set(x - JOINT[b][0], y - JOINT[b][1], z - JOINT[b][2]); this.bones[b].add(m); return m; }
  async build(step) {
    const P = this.P, Un = this.U, dt = P.detail || 1, q = LITE ? 1.42 : dt, qh = LITE ? 1.22 : dt, H = HEAD, wait = async () => { step && step(); await new Promise(r => setTimeout(r)); };
    const HL = headShapes(P), T = torso(P, .012), body = [...T, ...mir(s => sleeve(P, s, .01)).flat(), ...legs(P, .012), ...neckBase(P)], ao = (x, y, z) => Math.min(evalSDF(body, x, y, z), y > 1.42 ? evalSDF(HL, x, y, z) : 9);
    const skin = charMat('skin', P.skin, Un);
    /* head and neck */
    this.add(sculpt([...HL, ...neckBase(P), KEEP((x, y) => 1.4 - y, .004)], [-.16, 1.38, -.13], [.16, H + .13, .13], .0029 * qh, ao), skin, true); await wait();
    const hair = charMat('hair', P.hairColor, Un); this.add(sculpt(hairShapes(P), [-.13, H - .24, -.21], [.13, H + .15, .12], .0034 * qh * (LITE ? 1.15 : 1)), hair, true);
    const brow = mir(s => [[.0135, .0215], [.031, .0252], [.0465, .0195]].map(([a, b]) => [s * a, H + b, .078])), bf = brow.flatMap(b => [SD.cap(b[0], b[1], (P.fem ? .0023 : .0034), P.fem ? .0024 : .0032), SD.cap(b[1], b[2], P.fem ? .0024 : .0032, .0009)].map(f => (x, y, z) => f(x, y, .078)));
    this.brow = this.add(sculpt([...HL, ADD(() => -.0014), KEEP((x, y, z) => Math.max(Math.min(...bf.map(f => f(x, y, z))), .05 - z), .001)], [-.06, H, .05], [.06, H + .045, .11], .0021), charMat('hair', P.hairColor, Un), true); await wait();
    /* eyes, lids, teeth */
    const eye = label(1024, 512, (c, w, h) => {
      c.fillStyle = '#efe9e2'; c.fillRect(0, 0, w, h); const x = 256, y = 256, g = c.createRadialGradient(x, y, 60, x, y, 230); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(190,110,100,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const i = c.createRadialGradient(x, y, 20, x, y, 78); i.addColorStop(0, P.eyes || '#5a3a1e'); i.addColorStop(.75, P.eyes || '#5a3a1e'); i.addColorStop(1, '#140c08'); c.fillStyle = i; c.beginPath(); c.arc(x, y, 78, 0, 7); c.fill();
      c.globalAlpha = .3; for (let a = 0; a < 90; a++) { c.strokeStyle = a & 1 ? '#e8c89a' : '#120904'; c.beginPath(); const t = a * .0698; c.moveTo(x + Math.cos(t) * 34, y + Math.sin(t) * 34); c.lineTo(x + Math.cos(t) * 70, y + Math.sin(t) * 70); c.stroke(); } c.globalAlpha = 1;
      c.fillStyle = '#050303'; c.beginPath(); c.arc(x, y, 32, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x + 24, y - 28, 10, 0, 7); c.fill();
    }, { roughness: .12 });
    const lidM = new THREE.MeshStandardMaterial({ color: new THREE.Color(P.skin).multiplyScalar(.86), roughness: .6, side: THREE.DoubleSide });
    this.eyes = mir(s => this.onBone('head', mk(new THREE.SphereGeometry(.0125, 40, 28), eye, 0, 0, 0, null, { cast: false }), s * .0315, H + .003, .0655));
    this.lids = mir(s => this.onBone('head', mk(new THREE.SphereGeometry(.01325, 32, 14, 0, 7, 0, Math.PI / 2), lidM, 0, 0, 0, null, { cast: false, rx: -.7 }), s * .0315, H + .003, .0655));
    this.onBone('head', mk(new THREE.SphereGeometry(.03, 32, 12, .95, 1.24, 1.35, .26), paintMat('#e9e2d4', .3), 0, 0, 0, null, { cast: false }), 0, H - .054, .0475);
    /* clothes */
    const top = P.top || 'tee', long = top !== 'tee', Ls = long ? .475 : .165, hem = top === 'hoodie' ? .9 : top === 'tee' ? .9 : .885, g = top === 'hoodie' ? .015 : .011, bb = P.build || 1;
    const fold = (x, y, z) => { const a = alongArm(x, y), arm = Math.abs(x) > .25 ? 1 : 0; return .0045 * noise3(x * 10 + 3, y * 7, z * 10) + .0024 * noise3(x * 24, y * 15 + x * 14, z * 24) + (arm ? .0034 * Math.sin(a * 120 + noise3(x * 9, y * 9, z * 9) * 4) * sstep(.13, 0, Math.abs(a - .29)) + .003 * Math.sin(a * 150) * sstep(.09, 0, Math.abs(a - .45)) : .0036 * Math.sin(y * 88 + noise3(x * 7, y * 4, z * 7) * 6) * sstep(1.12, .96, y)); };
    const CL = [], S = [...torso(P, g), ...mir(s => U(SD.cap([s * .092, .93, .002], [s * .1, .74, .004], .084 * bb + g + .004, .08 * bb + g + .006), .05)), U(SD.sph([0, .915, -.05], .1 * bb + g), .06), ...mir(s => sleeve(P, s, g)).flat(), ADD(fold), KEEP((x, y) => hem - y, .006), KEEP((x, y) => Math.min(alongArm(x, y) - Ls, Math.abs(x) - .25), .006)];
    if (top === 'hoodie') {
      S.push(U(SD.box([0, 1.01, .098 * bb], [.095, .052, .016], .014), .02), U(SD.ell([0, 1.44, -.108], [.105, .085, .048]), .03));
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = (i + 1) / 12 * Math.PI * 2, f = t => [Math.sin(t) * .079, 1.487 - Math.cos(t) * .034, -.026 + Math.cos(t) * .078]; S.push(U(SD.cap(f(a), f(b), .02), .016)); }
      S.push(CUT(SD.cap([0, 1.47, -.022], [0, 1.66, -.012], .057, .064), .012), KEEP((x, y) => hem - y, .006));
    } else {
      S.push(CUT(SD.cap([0, 1.462, -.03], [0, 1.62, -.012], .061, .066), .006), CUT(SD.ell(top === 'tee' ? [0, 1.475, .03] : [0, 1.492, .05], top === 'tee' ? [.06, .052, .07] : [.03, .05, .05]), .008));
      if (top !== 'tee') for (let i = 0; i < 11; i++) { const f = t => { const a = .34 + t / 11 * (Math.PI * 2 - .68); return [Math.sin(a) * .066, 1.522 - Math.cos(a) * .032, -.026 + Math.cos(a) * .068]; }, a = f(i), b = f(i + 1); CL.push(U(SD.cap(a, b, .0085), .008), U(SD.cap([a[0] * 1.09, a[1] - .015, a[2] * 1.09], [b[0] * 1.09, b[1] - .015, b[2] * 1.09], .009), .008)); }
      if (top !== 'tee') mir(s => CL.push(U(SD.cap([s * .025, 1.482, .045], [s * .046, 1.45, .07], .0085, .006), .008), U(SD.cap([s * .045, 1.488, .036], [s * .052, 1.452, .064], .0085, .006), .008)));
    }
    this.add(sculpt(S, [-.62, hem - .03, -.2], [.62, 1.56, .2], .0082 * q, ao), charMat('cloth', P.topColor, Un, P.style || (top === 'hoodie' ? 'hoodie' : top === 'shirt' ? 'shirt' : ''))); if (CL.length) this.add(sculpt(CL, [-.11, 1.42, -.13], [.11, 1.59, .12], LITE ? .0052 : .0042, ao), charMat('cloth', P.topColor, Un)); await wait();
    const pf = (x, y, z) => .014 * sstep(.87, .93, y) + .004 * noise3(x * 12, y * 7, z * 12) + .0022 * noise3(x * 26, y * 18, z * 26) + .0036 * Math.sin(y * 105 + noise3(x * 9, y * 5, z * 9) * 5) * (sstep(.1, 0, Math.abs(y - .49)) + sstep(.2, .07, y)) + .003 * Math.sin((y - Math.abs(x) * .8) * 90) * sstep(.09, 0, Math.abs(y - .86));
    this.pants = this.add(sculpt([...legs(P, .012), ADD(pf), KEEP((x, y) => Math.max(.045 - y, y - 1.04), .006)], [-.24, .02, -.2], [.24, 1.06, .2], .009 * q, ao), charMat(P.pants === 'denim' ? 'denim' : 'cloth', P.pantsColor, Un)); await wait();
    const sh = mir(s => [U(SD.box([s * .115, .015, .046], [.042, .015, .122], .0145), .012), U(SD.ell([s * .115, .045, .078], [.0445, .042, .092]), .016), U(SD.cap([s * .112, .052, -.035], [s * .111, .1, -.022], .043, .047), .025), CUT(SD.cap([s * .111, .1, -.018], [s * .111, .2, -.018], .038), .006)]).flat();
    this.add(sculpt(sh, [-.18, -.01, -.11], [.18, .15, .21], .0062 * q, ao), charMat('shoe', P.shoes || '#2b2d33', Un));
    mir(s => {
      const M = new THREE.Matrix4().makeBasis(V(0, 0, -s), armDir(s), palmN(s)).setPosition(...JOINT[s > 0 ? 'haL' : 'haR']), t0 = long ? .452 : .1;
      const L = [armPart(s, t0, .275, .04, .036, .02), armPart(s, .275, .34, .037, .0385, .03), armPart(s, .34, .51, .0385, .0255, .02), ...handShapes(M, -s, P.hands || 'relaxed'), KEEP((x, y) => t0 - alongArm(x, y), .004)];
      const a = .178 + (t0 - .06) * K7, b = .178 + .76 * K7, box = s > 0 ? [a, b] : [-b, -a]; this.add(sculpt(L, [box[0], .84, -.12], [box[1], 1.405 - (t0 - .06) * K7, .1], .0036 * qh, null), skin);
    });
    this.bones.head.scale.setScalar(P.fem ? 1.07 : 1.05); this.makeProxies(); await wait(); return this;
  }
  makeProxies() {
    const M = new THREE.MeshBasicMaterial(), put = (b, g, p, q, zone) => { const m = new THREE.Mesh(g, M); m.position.set(p[0] - JOINT[b][0], p[1] - JOINT[b][1], p[2] - JOINT[b][2]); if (q) m.quaternion.copy(q); m.visible = false; m.userData = { person: this, zone, bone: b }; this.bones[b].add(m); this.proxies.push(m); };
    this.proxies = []; const ell = (a, b, c) => new THREE.SphereGeometry(1, 28, 20).scale(a, b, c), seg = (b, e, r, zone) => { const a = V(...JOINT[b]), d = V(...JOINT[e]).sub(a), l = d.length(); put(b, new THREE.CapsuleGeometry(r, l * .92, 6, 18), a.addScaledVector(d, .5).toArray(), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), zone); };
    put('head', ell(.088, .13, .108), [0, HEAD - .002, 0], null, 'head'); put('chest', ell(.19, .19, .125), [0, 1.31, -.008], null, 'chest'); put('spine', ell(.15, .14, .115), [0, 1.09, 0], null, 'belly'); put('hips', ell(.175, .12, .125), [0, .95, -.005], null, 'hips');
    for (const s of ['L', 'R']) { seg('up' + s, 'fo' + s, .058, 'arm'); seg('fo' + s, 'ha' + s, .046, 'arm'); seg('th' + s, 'sh' + s, .088, 'thigh' + s); seg('sh' + s, 'ft' + s, .062, 'shin' + s); put('ha' + s, new THREE.SphereGeometry(.06), [JOINT['ha' + s][0] * 1.12, JOINT['ha' + s][1] - .05, -.02], null, 'wrist'); }
  }
  /* world position / outward direction of a named spot on the body */
  at(n, out = V()) { const a = this.anchors[n], j = JOINT[a[0]]; return out.set(a[1][0] - j[0], a[1][1] - j[1], a[1][2] - j[2]).applyMatrix4(this.bones[a[0]].matrixWorld); }
  dir(n, out = V()) { const a = this.anchors[n]; return out.set(...a[2]).normalize().transformDirection(this.bones[a[0]].matrixWorld); }
  toRest(bone, w) { const j = JOINT[bone]; return this.bones[bone].worldToLocal(w.clone()).add(V(...j)); }

  /* ---------- posing ---------- */
  solve(sp) {
    const o = this.obj, op = o.position.clone(), oq = o.quaternion.clone(), par = o.parent, keep = this.read(); if (par) par.remove(o); o.position.set(0, 0, 0); o.quaternion.identity();
    const B = this.bones, E = (a = [0, 0, 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a[0], a[1], a[2], 'YXZ')), Q = new THREE.Quaternion();
    for (const b of BONES) B[b].quaternion.identity();
    B.hips.position.set(...(sp.p || JOINT.hips)); B.hips.quaternion.copy(E(sp.r)); for (const b of ['spine', 'chest', 'neck', 'head']) B[b].quaternion.copy(E(sp[b])); o.updateMatrixWorld(true);
    const basis = (d, h) => { const x = d.clone().normalize(), z = x.clone().cross(h).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); };
    const setW = (b, q) => { B[b].quaternion.copy(B[b].parent.getWorldQuaternion(Q).invert().multiply(q)); B[b].updateMatrixWorld(true); }, wp = b => B[b].getWorldPosition(V());
    const aim = (b, d0, h0, d, h) => setW(b, basis(d, h).multiply(basis(d0, h0).invert()));
    const ik = (a, b, e, fl, T, pole) => {
      const S = wp(a), l1 = V(...JOINT[a]).distanceTo(V(...JOINT[b])), l2 = V(...JOINT[b]).distanceTo(V(...JOINT[e])), D = T.clone().sub(S), L = clamp(D.length(), .06, (l1 + l2) * .998); D.normalize();
      const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), n = pole.clone().addScaledVector(D, -pole.dot(D)).normalize(), el = S.clone().addScaledVector(D, l1 * c).addScaledVector(n, l1 * Math.sqrt(1 - c * c)), h = n.clone().cross(D).normalize();
      const r1 = V(...JOINT[b]).sub(V(...JOINT[a])).normalize(), r2 = V(...JOINT[e]).sub(V(...JOINT[b])).normalize();
      aim(a, r1, r1.clone().cross(fl), el.clone().sub(S).normalize(), h); aim(b, r2, r2.clone().cross(fl), S.addScaledVector(D, L).sub(el).normalize(), h);
    };
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const l = sp['leg' + n] || sp.leg; if (l) { ik('th' + n, 'sh' + n, 'ft' + n, V(0, 0, -1), V((sp['leg' + n] ? 1 : s) * l.t[0], l.t[1], l.t[2]), V(...(l.k || [0, 0, 1]))); setW('ft' + n, E(l.f)); }
      const a = sp['arm' + n] || sp.arm; if (a) {
        const m = sp['arm' + n] ? 1 : s, f = v => V(m * v[0], v[1], v[2]), T = f(a.t), po = f(a.k || [.4, -.6, -.6]); let d = a.d && f(a.d), pn = a.n && f(a.n);
        if (a.rel) { const b = B[a.rel], q = b.getWorldQuaternion(new THREE.Quaternion()); T.sub(V(...JOINT[a.rel])).applyMatrix4(b.matrixWorld); po.applyQuaternion(q); d && d.applyQuaternion(q); pn && pn.applyQuaternion(q); }
        ik('up' + n, 'fo' + n, 'ha' + n, V(0, 0, 1), T, po); if (d) aim('ha' + n, armDir(s), palmN(s), d, pn);
      }
    }
    const r = this.read(); this.write(keep); o.position.copy(op); o.quaternion.copy(oq); if (par) par.add(o); o.updateMatrixWorld(true); return r;
  }
  read() { return { p: this.bones.hips.position.clone(), q: BONES.map(b => this.bones[b].quaternion.clone()) }; }
  write(r) { this.bones.hips.position.copy(r.p); BONES.forEach((b, i) => this.bones[b].quaternion.copy(r.q[i])); }
  pose(n) { return this.poses[n] || (this.poses[n] = this.solve(typeof POSES[n] === 'function' ? POSES[n](this) : POSES[n])); }
  set(n) { this.now = this.pose(n); this.cur = { p: this.now.p.clone(), q: this.now.q.map(q => q.clone()) }; this.queue = []; this.write(this.cur); this.state = n; this.obj.updateMatrixWorld(true); }
  go(...seq) { this.queue = []; for (let i = 0; i < seq.length; i += 2) this.queue.push({ to: seq[i], d: seq[i + 1], t: 0 }); this.state = seq[seq.length - 2]; }
  nudge(b, x, y = 0, z = 0) { this.bones[b].quaternion.multiply(_nq.setFromEuler(_ne.set(x, y, z))); }
  kick(v) { this.kickV = v; }
  tick(dt, eye) {
    if (!this.cur) return; this.t += dt; const t = this.t, c = this.cur, k = this.queue && this.queue[0];
    if (k) {
      if (!k.from) k.from = { p: c.p.clone(), q: c.q.map(q => q.clone()) }; k.t = Math.min(1, k.t + dt / k.d); const e = k.t * k.t * (3 - 2 * k.t), T = this.pose(k.to);
      c.p.lerpVectors(k.from.p, T.p, e); c.q.forEach((q, i) => q.slerpQuaternions(k.from.q[i], T.q[i], e)); if (k.t >= 1) this.queue.shift();
    }
    this.write(c);
    const br = Math.sin(t * Math.PI * 2 * this.breathRate), inh = br > 0; if (inh !== this.inh) { this.inh = inh; this.onBreath && this.onBreath(inh); }
    this.U.uBreath.value = br * this.breathAmp; this.nudge('chest', -br * this.breathAmp * 2.2); this.nudge('neck', br * this.breathAmp * 1.6);
    this.nudge('head', noise3(t * .5, 1, 0) * .05 + this.nod * Math.sin(t * 7) * .12, noise3(t * .4, 5, 0) * .07 + this.shake * Math.sin(t * 9) * .22, noise3(t * .3, 9, 0) * .03);
    if (this.kickV) { this.nudge('spine', this.kickV * .13); this.nudge('chest', this.kickV * .1); this.nudge('neck', -this.kickV * .12); this.kickV *= Math.exp(-dt * 9); if (Math.abs(this.kickV) < .01) this.kickV = 0; }
    this.nudge('jaw', clamp(this.jaw + (this.talk > 0 ? .07 + .09 * Math.sin(t * 17) * Math.sin(t * 5.3) : 0), 0, .4)); if (this.talk > 0) this.talk -= dt;
    this.blink = (this.blink ?? 2) - dt; if (this.blink < -.16) this.blink = rnd(1.5, 4.5); const cl = Math.max(this.eyesClosed, this.blink < 0 ? Math.sin(-this.blink / .16 * Math.PI) : 0);
    this.lids.forEach(l => l.rotation.x = lerp(-.62 + this.worry * .1, .55, cl)); this.brow.position.y = 0;
    if (eye && this.eyes) { const h = this.bones.head; h.updateWorldMatrix(true, false); const p = h.worldToLocal(_nv.copy(eye)).sub(_nw.set(0, .11, .07)); const y = clamp(Math.atan2(p.x, Math.max(p.z, .02)), -.42, .42), x = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -.25, .3); this.eyes.forEach(e => { e.rotation.y += (y - e.rotation.y) * Math.min(1, dt * 7); e.rotation.x += (x - e.rotation.x) * Math.min(1, dt * 7); }); }
  }
}
const _nq = new THREE.Quaternion(), _ne = new THREE.Euler(), _nv = V(), _nw = V();
const THROAT = { rel: 'neck', t: [.1, 1.425, .125], d: [-.62, .7, -.3], n: [-.42, 0, -.9], k: [.75, -.6, .15] };
const DOWN = { t: [.245, .84, .05], d: [-.02, -1, .12], n: [-1, 0, 0], k: [.35, 0, -1] };
const POSES = {
  stand: { p: [0, .955, 0], leg: { t: [.115, .09, 0], f: [0, 0, 0] }, arm: DOWN },
  worried: { p: [0, .952, 0], spine: [.06, 0, 0], leg: { t: [.12, .09, 0], f: [0, 0, 0] }, armL: DOWN, armR: { rel: 'chest', t: [-.17, 1.3, .2], d: [.8, .45, -.1], n: [.1, .1, -1], k: [-.5, -.9, 0] } },
  phone: { p: [.01, .954, 0], neck: [0, 0, .05], leg: { t: [.12, .09, 0], f: [0, 0, 0] }, armL: { rel: 'spine', t: [.2, 1.03, .16], d: [-.9, .1, .1], n: [-.1, 0, -1] }, armR: { rel: 'head', t: [-.152, 1.535, .04], d: [.22, .95, -.12], n: [.93, -.2, -.05], k: [-.7, -.8, .1] } },
  sit: { p: [0, .565, 0], r: [.1, 0, 0], spine: [.16, 0, 0], chest: [.12, 0, 0], head: [-.12, 0, 0], leg: { t: [.14, .09, .4], k: [0, .7, .7], f: [0, 0, 0] }, armR: THROATR(), armL: { t: [.17, .63, .34], d: [-.15, -.2, .95], n: [0, -1, -.15], k: [.8, -.2, -.6] } },
  slide: { p: [0, .13, .72], r: [-.35, 0, 0], spine: [.05, 0, 0], leg: { t: [.14, .085, 1.42], k: [0, 1, .3], f: [-1.1, 0, 0] }, arm: { t: [.3, .1, .45], d: [.3, -.1, .8], n: [0, -1, 0], k: [.6, .3, -.7] } },
  lie: { p: [0, .118, 1.1], r: [-Math.PI / 2, 0, 0], neck: [.06, 0, 0], leg: { t: [.13, .055, 1.965], k: [.15, 1, 0], f: [-1.35, 0, 0] }, arm: { t: [.33, .05, 1.08], d: [.15, -.02, 1], n: [-.6, -.8, 0], k: [1, .2, 0] } },
  lieup: { p: [0, .118, 1.1], r: [-Math.PI / 2, 0, 0], neck: [.06, 0, 0], leg: { t: [.12, .36, 1.88], k: [.1, 1, 0], f: [-1.1, 0, 0] }, arm: { t: [.33, .05, 1.08], d: [.15, -.02, 1], n: [-.6, -.8, 0], k: [1, .2, 0] } },
  choke: { p: [0, .945, -.01], r: [.08, 0, 0], spine: [.08, 0, 0], chest: [.06, 0, 0], neck: [-.03, 0, 0], leg: { t: [.15, .09, .01], f: [0, 0, 0] }, arm: THROAT },
  lean: { p: [0, .915, -.13], r: [.5, 0, 0], spine: [.32, 0, 0], chest: [.2, 0, 0], neck: [-.1, 0, 0], leg: { t: [.16, .09, .02], f: [0, 0, 0] }, arm: THROAT },
  recover: { p: [0, .9, -.1], r: [.42, 0, 0], spine: [.2, 0, 0], neck: [-.1, 0, 0], head: [-.2, 0, 0], leg: { t: [.16, .09, .03], k: [.1, 0, 1], f: [0, 0, 0] }, arm: { t: [.17, .6, .2], d: [-.1, -.7, .6], n: [-.2, -.5, -.8], k: [.8, .1, -.5] } },
  hurt: { p: [0, .118, 0], r: [-Math.PI / 2, 0, 0], neck: [.3, 0, 0], head: [.12, 0, 0], legR: { t: [-.14, .055, .862], k: [-.1, 1, 0], f: [-1.3, 0, 0] }, legL: { t: [.17, .1, .56], k: [.1, 1, 0], f: [-.1, 0, 0] }, armL: { rel: 'spine', t: [.17, 1.06, .165], d: [-.93, -.2, .02], n: [-.05, 0, -1], k: [.9, -.3, -.2] }, armR: { t: [-.36, .05, -.12], d: [-.1, -.03, 1], n: [.5, -.85, 0], k: [-1, .2, 0] } },
  limp: { p: [0, .118, 0], r: [-Math.PI / 2, 0, 0], neck: [0, .35, 0], leg: { t: [.15, .055, .862], k: [.2, 1, 0], f: [-1.45, 0, 0] }, arm: { t: [.4, .045, -.05], d: [.3, -.03, .9], n: [-.2, .95, 0], k: [1, .1, 0] } }
};
function THROATR() { return { rel: 'neck', t: [-.1, 1.425, .125], d: [.6, .72, -.3], n: [.42, 0, -.9], k: [-.75, -.6, .15] }; }

const CAST = {
  maya: { name: 'Maya', fem: true, build: .93, jaw: .9, lip: 1.12, nose: .84, skin: '#b9805c', hair: 'bob', hairColor: '#1d120e', eyes: '#4a2c17', top: 'hoodie', topColor: '#c98a2b', pants: 'denim', pantsColor: '#2f4a6d', shoes: '#c4c0b8' },
  theo: { name: 'Theo', build: 1.02, jaw: 1.03, skin: '#e0ab88', hair: 'short', hairColor: '#4a2c1a', eyes: '#3f6076', top: 'shirt', topColor: '#2f6b4f', pants: 'cloth', pantsColor: '#4a4844', shoes: '#33302c', detail: 1.25 },
  daniel: { name: 'Daniel', build: 1.08, jaw: 1.06, nose: 1.1, skin: '#dfa584', hair: 'crop', hairColor: '#6a625a', eyes: '#52656b', top: 'shirt', topColor: '#7d93b5', pants: 'cloth', pantsColor: '#35363c', shoes: '#2a1c14', hands: 'clutch' },
  ana: { name: 'Ana', fem: true, build: .95, jaw: .92, lip: 1.08, nose: .88, skin: '#c78f6b', hair: 'bun', hairColor: '#231612', eyes: '#3d2614', top: 'shirt', style: 'apron', topColor: '#d9d5cc', pants: 'cloth', pantsColor: '#22242a', shoes: '#1d1d20', detail: 1.25 },
  sam: { name: 'Sam', build: 1.04, jaw: 1.04, lip: 1.25, nose: 1.12, skin: '#6d432c', hair: 'curly', hairColor: '#0f0c0b', eyes: '#2a170c', top: 'tee', topColor: '#7d8b93', pants: 'denim', pantsColor: '#33475f', shoes: '#6b4a2a' },
  riley: { name: 'Riley', build: 1, jaw: .92, skin: '#e8b795', hair: 'bob', hairColor: '#8a4a22', eyes: '#4d6b4a', top: 'shirt', style: 'vest', topColor: '#3b4a5c', pants: 'cloth', pantsColor: '#3a3c40', shoes: '#4a3524', detail: 1.25 }
};
