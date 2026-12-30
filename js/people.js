'use strict';
/* People: rigged models from the Microsoft Rocketbox library (MIT), converted to one simple
   skeleton whose bones all rest unrotated. Poses use simple IK. Faces talk, blink and show pain.
   Rest pose stands at the origin facing +z, arms 45 degrees down. Units are metres. */
/* the poses below were written for these joint positions; limb targets move with each person's own joints */
const REF = { hips: [0, .96, 0], spine: [0, 1.07, -.005], chest: [0, 1.24, -.015], neck: [0, 1.465, -.025], head: [0, 1.55, -.012] };
const GRIPS = { flat: [.0, 0], open: [.06, .1], relaxed: [.28, .3], clutch: [.42, .5], hold: [.95, .8], fist: [1.32, 1] };
const mir = f => [1, -1].map(f), _nv = V(), _nw = V(), _nq = new THREE.Quaternion(), _ne = new THREE.Euler();

/* ---------- loading ---------- */
const Load = {
  gltf: null, bmp: new Map(),
  model(u) { this.gltf ||= new GLTFLoader(); return this.gltf.loadAsync(Assets.u(u)); },
  async tex(u, srgb, max) {
    const b = await (await fetch(Assets.u(u))).blob(), o = { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let im = await createImageBitmap(b, o);
    if (max && im.width > max) { const s = im; im = await createImageBitmap(b, { ...o, resizeWidth: max, resizeHeight: Math.round(max * s.height / s.width), resizeQuality: 'high' }); s.close(); }
    const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LITE ? 4 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  }
};

/* ---------- skin, cloth and what the injury does to them ---------- */
const GL_HEAD = `varying vec3 vRest; uniform float uHives,uPallor,uCyan,uBloodR,uSwell,uSkin; uniform vec3 uWound,uMouth,uEyeL; float gW=0.,gE=0.,gSk=0.,gH=0.;
float hs(vec3 p){ivec3 q=ivec3(p);uint n=uint(q.x)*1597334673u^uint(q.y)*3812015801u^uint(q.z)*2798796415u;n=(n^(n>>15))*2246822519u;n^=n>>13;return float(n&0xffffffu)/16777215.;}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bumpy(vec3 N,vec3 P,float h){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}\n`;
const GL_FX = {
  head: `{vec3 c=diffuseColor.rgb;gSk=smoothstep(.05,.13,c.r-c.b);vec3 e=vec3(abs(vRest.x),vRest.yz)-uEyeL;gE=1.-smoothstep(.0118,.0135,length(e));gSk*=1.-gE;
    vec3 m=(vRest-uMouth)/vec3(.03,.013,.03);float lp=exp(-dot(m,m))*gSk;
    if(uHives>.01){float w=.42*ns(vRest*78.)+.36*ns(vRest*33.+4.)+.22*ns(vRest*180.);float hv=smoothstep(.5,.66,w+.12*(uHives-1.))*min(1.,uHives*1.6)*gSk*step(uMouth.y-.16,vRest.y);c=mix(c,c*vec3(1.1,.66,.62)+vec3(.035,0.,0.),hv*.7);gH=hv*.00045;}
    float l=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(l)*vec3(1.1,1.03,.96),uPallor*.5*gSk);c=mix(c,vec3(l)*vec3(.78,.84,1.12),clamp(uCyan*(.42+.6*lp),0.,.85)*gSk);
    diffuseColor.rgb=c;}`,
  body: `{vec3 c=diffuseColor.rgb;gSk=smoothstep(.06,.14,c.r-c.b)*uSkin*step(.18,abs(vRest.x)+step(1.36,vRest.y));
    if(uHives>.01){float w=.42*ns(vRest*78.)+.36*ns(vRest*33.+4.)+.22*ns(vRest*180.);float hv=smoothstep(.5,.66,w+.12*(uHives-1.))*min(1.,uHives*1.6)*gSk;c=mix(c,c*vec3(1.1,.66,.62)+vec3(.035,0.,0.),hv*.7);gH=hv*.00045;}
    c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.1,1.03,.96),uPallor*.45*gSk);
    if(uBloodR>.001){float r=ns(vRest*70.)*.55+ns(vRest*190.)*.3+ns(vRest*24.)*.35;vec3 q=vRest-uWound;q.y+=.01;float bd=length(q*vec3(1.,.7,1.))+(r-.6)*.042;gW=1.-smoothstep(uBloodR*.78,uBloodR,bd);c=mix(c,c*vec3(.3,.018,.02)+vec3(.05,.0012,.002),gW*.96);
      vec2 g=(vRest.xy-uWound.xy)/vec2(.036,.0085);float tr=step(-.0,vRest.z-uWound.z+.05)*(1.-smoothstep(.7,1.12,length(g)+(r-.6)*.8));c=mix(c,vec3(.035,.0008,.001),tr);gW=max(gW,tr);gH-=tr*.003;}
    diffuseColor.rgb=c;}`,
  hair: `diffuseColor.rgb*=mix(.35,1.,smoothstep(.45,.95,diffuseColor.a));`
};
function personMat(kind, map, normalMap, Un, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: kind === 'head' ? .56 : kind === 'hair' ? .5 : .82, metalness: 0, normalScale: new THREE.Vector2(1, 1), ...extra });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, Un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uBreath,uSwell,uDent; uniform vec3 uMouth,uEyeL,uChest,uBelly;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest=position;{vec3 q=(position-uChest)/vec3(.2,.2,.15);transformed+=normal*uBreath*exp(-dot(q,q)*1.4);vec3 bl=(position-uBelly)/vec3(.085,.06,.07);transformed-=normal*uDent*exp(-dot(bl,bl));${kind === 'head' ? 'vec3 a=(position-uMouth)/vec3(.03,.0145,.026),b=(vec3(abs(position.x),position.yz)-uEyeL-vec3(.002,.0,.012))/vec3(.02,.013,.018);float ey=1.-step(length(vec3(abs(position.x),position.yz)-uEyeL),.0135);transformed+=normal*uSwell*(.0042*exp(-dot(a,a))+.0032*exp(-dot(b,b))*ey);' : ''}}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL_HEAD).replace('#include <map_fragment>', '#include <map_fragment>\n' + GL_FX[kind])
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;roughnessFactor=mix(roughnessFactor,.5-uPallor*.1,gSk);roughnessFactor=mix(roughnessFactor,.16,gW);roughnessFactor=mix(roughnessFactor,.06,gE);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif(gH!=0.)normal=bumpy(normal,-vViewPosition,gH);normal=normalize(mix(normal,nonPerturbedNormal,gE));`);
  };
  m.customProgramCacheKey = () => 'person' + kind; return m;
}

/* ---------- the person ---------- */
class Person {
  constructor(P) {
    this.P = P; this.name = P.name; this.obj = new THREE.Group(); this.bones = {}; this.t = rnd(10); this.poses = {}; this.R = {};
    this.U = { uHives: { value: 0 }, uPallor: { value: 0 }, uCyan: { value: 0 }, uBloodR: { value: 0 }, uWound: { value: V(0, -9, 0) }, uBreath: { value: 0 }, uSwell: { value: 0 }, uSkin: { value: 1 }, uMouth: { value: V() }, uEyeL: { value: V() }, uChest: { value: V(0, 1.2, 0) }, uDent: { value: 0 }, uBelly: { value: V(0, -9, 0) } };
    this.breathRate = .27; this.breathAmp = .006; this.wheeze = 0; this.jaw = 0; this.worry = 0; this.pain = 0; this.eyesClosed = 0; this.shake = 0; this.nod = 0; this.mouth = { aa: 0, E: 0, O: 0, U: 0, PP: 0, SS: 0, FF: 0 };
  }
  async build(step) {
    const n = this.P.model, U = 'people/' + n, big = this.P.patient || !LITE, T = (f, s, m) => Load.tex(`${U}_${f}.webp`, s, m), H = this.P.parts;
    const [g, info, bd, bn, hd, hn, hr, he, hen] = await Promise.all([Load.model(U + '.glb'), fetch(Assets.u(U + '.json')).then(r => r.json()), T('body', 1, big ? 2048 : 1024), T('body_n', 0), T('head', 1, big ? 2048 : 1024), T('head_n', 0), H.includes('hair') ? T('hair', 1) : null, H.includes('helmet') ? T('helmet', 1) : null, H.includes('helmet') ? T('helmet_n', 0) : null]); step && step();
    this.U.uMouth.value.set(...info.mouth); this.U.uEyeL.value.set(...info.eyeL);
    const mats = { body: personMat('body', bd, bn, this.U), head: personMat('head', hd, hn, this.U), hair: hr && personMat('hair', hr, null, this.U, { alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide }), helmet: he && new THREE.MeshStandardMaterial({ map: he, normalMap: hen, roughness: .35 }) };
    this.obj.add(g.scene); this.obj.updateMatrixWorld(true); this.names = []; this.J = {}; this.face = []; this.rest = [];
    g.scene.traverse(o => { if (o.isBone) { this.bones[o.name] = o; this.names.push(o.name); this.J[o.name] = o.getWorldPosition(V()).toArray(); } });
    g.scene.traverse(o => { if (!o.isSkinnedMesh) return; o.material = mats[o.material.name] || mats.body; o.frustumCulled = false; o.castShadow = o.material !== mats.hair; o.receiveShadow = true; if (o.morphTargetDictionary && 'aa' in o.morphTargetDictionary) this.face.push(o); const m = new THREE.Mesh(o.geometry); m.updateMatrixWorld(); this.rest.push(m); if (o.material === mats.body) this.bodyMesh = o; });
    this.mats = mats; this.measure(info); this.fingers(); this.makeProxies(); step && step(); return this;
  }
  /* find the surface of the resting body: where a line from p in direction d first meets it */
  hit(p, d) { const r = Person.ray ||= new THREE.Raycaster(); r.set(V(...p), V(...d).normalize()); const h = r.intersectObjects(this.rest, false)[0]; return h ? h.point : null; }
  skin(p, d, far = .6) { const n = V(...d).normalize(), q = V(...p).addScaledVector(n, far), h = this.hit(q.toArray(), n.clone().negate().toArray()); return (h || V(...p).addScaledVector(n, .08)).toArray(); }
  measure(info) {
    const J = this.J, y = (a, b, t) => lerp(J[a][1], J[b][1], t), cz = J.chest[2]; this.zs = J.neck[2] - REF.neck[2]; this.U.uChest.value.set(0, 1.2, cz + .06);
    const tz = s => lerp(J['th' + s][2], J['sh' + s][2], .5), ty = lerp(J.thL[1], J.shL[1], .5), at = (b, p, d) => [b, this.skin(p, d), d];
    this.anchors = {
      back: at('chest', [0, y('chest', 'neck', .36), cz], [0, 0, -1]), belly: at('spine', [0, J.spine[1] + .045, J.spine[2]], [0, 0, 1]), breast: at('chest', [0, y('chest', 'neck', .36), cz], [0, 0, 1]), mouth: ['head', info.mouth, [0, 0, 1]], face: ['head', [0, info.mouth[1] + .035, info.mouth[2] + .01], [0, 0, 1]],
      shoulderL: at('chest', [J.upL[0] - .02, J.upL[1], J.upL[2]], [.5, .8, 0]), shoulderR: at('chest', [J.upR[0] + .02, J.upR[1], J.upR[2]], [-.5, .8, 0]), wristL: ['haL', J.haL, [0, 0, 1]], wristR: ['haR', J.haR, [0, 0, 1]], feet: ['ftR', [-.02, .05, 0], [0, -1, 0]],
      thighL: at('thL', [lerp(J.thL[0], J.shL[0], .5), ty, tz('L')], [1, 0, 0]), thighR: at('thR', [lerp(J.thR[0], J.shR[0], .5), ty, tz('R')], [-1, 0, 0])
    };
    this.U.uBelly.value.set(...this.anchors.belly[1]);
    /* the thigh is not centred on its bone: find its real middle and thickness */
    this.thOff = {}; let rs = 0; for (const s of ['L', 'R']) { const a = [lerp(J['th' + s][0], J['sh' + s][0], .5), ty, tz(s)], x1 = this.skin(a, [1, 0, 0], .13)[0], x0 = this.skin(a, [-1, 0, 0], .13)[0], z1 = this.skin(a, [0, 0, 1], .2)[2], z0 = this.skin(a, [0, 0, -1], .2)[2]; this.thOff[s] = V((x1 + x0) / 2 - a[0], 0, (z1 + z0) / 2 - a[2]); rs += (x1 - x0 + z1 - z0) / 8; } this.R.th = rs;
  }
  axis(y) { const J = this.J, t = clamp((J.thR[1] - y) / (J.thR[1] - J.shR[1])); return [lerp(J.thR[0], J.shR[0], t), y, lerp(J.thR[2], J.shR[2], t)]; } /* middle of the right thigh at height y */
  outline(y) { const a = this.axis(y), h = (d, n) => this.skin(a, d, n), x1 = h([1, 0, 0], .13)[0], x0 = h([-1, 0, 0], .13)[0], z1 = h([0, 0, 1], .2)[2], z0 = h([0, 0, -1], .2)[2]; return { x: (x1 + x0) / 2, z: (z1 + z0) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2, front: z1 }; }
  girth(y) { const a = this.axis(y); let s = 0; const n = 14; for (let i = 0; i < n; i++) { const d = [Math.cos(i / n * 6.283), 0, Math.sin(i / n * 6.283)], h = this.skin(a, d, .13); s += Math.hypot(h[0] - a[0], h[2] - a[2]); } return Math.min(s / n, .1); }
  wound(y) { const a = this.axis(y), d = [-.42, 0, 1], p = this.skin(a, d, .25); this.anchors.wound = ['thR', p, d]; this.U.uWound.value.set(...p); return p; }
  fingers() { /* which way each hand points, faces and curls */
    this.H = {}; for (const [S, s] of [['L', 1], ['R', -1]]) { const J = this.J, w = V(...J['ha' + S]), d = V(...J[S + '20']).sub(w).normalize(), a = V(...J[S + '10']).sub(V(...J[S + '40'])).normalize(), n = d.clone().cross(a).multiplyScalar(s).normalize(), td = V(...J[S + '01']).sub(V(...J[S + '00'])).normalize(), to = n.clone().multiplyScalar(.75).addScaledVector(a, -.65).normalize(); this.H[S] = { d, n, curl: d.clone().cross(n).normalize(), thumb: td.clone().cross(to).normalize(), side: a.clone() }; }
  }
  grip(S, g, set) { const [c, t] = GRIPS[g] || GRIPS.relaxed, h = this.H[S], q = new THREE.Quaternion(); for (let f = 1; f < 5; f++) for (let j = 0; j < 3; j++) if (this.bones[S + f + j]) set(S + f + j, q.setFromAxisAngle(h.curl, c * [.95, 1.15, .75][j] * (1 + (f - 1) * .06))); for (let j = 0; j < 3; j++) set(S + '0' + j, q.setFromAxisAngle(h.thumb, t * [.5, .55, .6][j])); }
  makeProxies() {
    const J = this.J, M = new THREE.MeshBasicMaterial(), z = this.zs, put = (b, g, p, q, zone) => { const m = new THREE.Mesh(g, M); m.position.set(p[0] - J[b][0], p[1] - J[b][1], p[2] - J[b][2]); if (q) m.quaternion.copy(q); m.visible = false; m.userData = { person: this, zone, bone: b }; this.bones[b].add(m); this.proxies.push(m); }; this.proxies = [];
    const ell = (a, b, c) => new THREE.SphereGeometry(1, 28, 20).scale(a, b, c), seg = (b, e, r, zone, off) => { const a = V(...J[b]); if (off) a.add(off); const d = V(...J[e]).add(off || V()).sub(a), l = d.length(); put(b, new THREE.CapsuleGeometry(r, l * .92, 6, 18), a.addScaledVector(d, .5).toArray(), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), zone); }, A = this.anchors, mid = (a, b) => (A[a][1][2] + A[b][1][2]) / 2, dep = (a, b) => (A[a][1][2] - A[b][1][2]) / 2;
    const hy = this.U.uEyeL.value.y + .012; const hf = this.skin([0, hy - .01, J.head[2]], [0, 0, 1], .3)[2], hb = this.skin([0, hy + .03, J.head[2]], [0, 0, -1], .3)[2]; put('head', ell(.09, .13, (hf - hb) / 2 + .028), [0, hy, (hf + hb) / 2], null, 'head'); put('chest', ell(.185, .19, dep('breast', 'back') + .006), [0, 1.31, mid('breast', 'back')], null, 'chest'); put('spine', ell(.15, .14, .118), [0, 1.09, A.belly[1][2] - .112], null, 'belly'); put('hips', ell(.172, .12, .122), [0, .95, J.hips[2]], null, 'hips');
    for (const s of ['L', 'R']) { seg('up' + s, 'fo' + s, .055, 'arm'); seg('fo' + s, 'ha' + s, .044, 'arm'); seg('th' + s, 'sh' + s, this.R.th + .003, 'thigh' + s, this.thOff[s]); seg('sh' + s, 'ft' + s, .062, 'shin' + s); put('ha' + s, new THREE.SphereGeometry(.06), J[s + '20'], null, 'wrist'); }
  }
  at(n, out = V()) { const a = this.anchors[n], j = this.J[a[0]]; return out.set(a[1][0] - j[0], a[1][1] - j[1], a[1][2] - j[2]).applyMatrix4(this.bones[a[0]].matrixWorld); }
  dir(n, out = V()) { const a = this.anchors[n]; return out.set(...a[2]).normalize().transformDirection(this.bones[a[0]].matrixWorld); }
  toRest(bone, w) { return this.bones[bone].worldToLocal(w.clone()).add(V(...this.J[bone])); }

  /* ---------- posing ---------- */
  solve(sp) {
    const o = this.obj, op = o.position.clone(), oq = o.quaternion.clone(), par = o.parent, keep = this.read(), J = this.J; if (par) par.remove(o); o.position.set(0, 0, 0); o.quaternion.identity();
    const B = this.bones, E = (a = [0, 0, 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a[0], a[1], a[2], 'YXZ')), Q = new THREE.Quaternion(), P = n => V(...J[n]);
    for (const b of this.names) B[b].quaternion.identity(); const hp = sp.p || REF.hips; B.hips.position.set(hp[0], hp[1] + (J.hips[1] - REF.hips[1]) * (hp[1] > .5 ? 1 : 0), hp[2]); B.hips.quaternion.copy(E(sp.r)); for (const b of ['spine', 'chest', 'neck', 'head']) B[b].quaternion.copy(E(sp[b])); o.updateMatrixWorld(true);
    const basis = (d, h) => { const x = d.clone().normalize(), z = x.clone().cross(h).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); };
    const setW = (b, q) => { B[b].quaternion.copy(B[b].parent.getWorldQuaternion(Q).invert().multiply(q)); B[b].updateMatrixWorld(true); }, wp = b => B[b].getWorldPosition(V()), aim = (b, d0, h0, d, h) => setW(b, basis(d, h).multiply(basis(d0, h0).invert()));
    const ik = (a, b, e, fl, T, pole) => {
      const S = wp(a), l1 = P(a).distanceTo(P(b)), l2 = P(b).distanceTo(P(e)), D = T.clone().sub(S), L = clamp(D.length(), .06, (l1 + l2) * .998); D.normalize();
      const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), n = pole.clone().addScaledVector(D, -pole.dot(D)).normalize(), el = S.clone().addScaledVector(D, l1 * c).addScaledVector(n, l1 * Math.sqrt(1 - c * c)), h = n.clone().cross(D).normalize(), r1 = P(b).sub(P(a)).normalize(), r2 = P(e).sub(P(b)).normalize();
      aim(a, r1, r1.clone().cross(fl), el.clone().sub(S).normalize(), h); aim(b, r2, r2.clone().cross(fl), S.addScaledVector(D, L).sub(el).normalize(), h);
    };
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const l = sp['leg' + n] || sp.leg; if (l) { ik('th' + n, 'sh' + n, 'ft' + n, V(0, 0, -1), V((sp['leg' + n] ? 1 : s) * l.t[0], l.t[1] + (J['ft' + n][1] - .09), l.t[2] + (hp[1] > .4 ? J['ft' + n][2] + .01 : 0)), V(...(l.k || [0, 0, 1]))); setW('ft' + n, E(l.f)); }
      const a = sp['arm' + n] || sp.arm; if (a) {
        const m = sp['arm' + n] ? 1 : s, f = v => V(m * v[0], v[1], v[2]), T = f(a.t), po = f(a.k || [.4, -.6, -.6]); let d = a.d && f(a.d), pn = a.n && f(a.n);
        if (a.rel) { const b = B[a.rel], q = b.getWorldQuaternion(new THREE.Quaternion()); T.sub(V(...REF[a.rel])).applyMatrix4(b.matrixWorld); po.applyQuaternion(q); d && d.applyQuaternion(q); pn && pn.applyQuaternion(q); }
        ik('up' + n, 'fo' + n, 'ha' + n, V(0, 0, 1), T, po); if (d) aim('ha' + n, this.H[n].d, this.H[n].n, d.normalize(), pn);
      }
      this.grip(n, (a && a.g) || 'relaxed', (b, q) => B[b].quaternion.copy(q));
    }
    const r = this.read(); this.write(keep); o.position.copy(op); o.quaternion.copy(oq); if (par) par.add(o); o.updateMatrixWorld(true); return r;
  }
  read() { return { p: this.bones.hips.position.clone(), q: this.names.map(b => this.bones[b].quaternion.clone()) }; }
  write(r) { this.bones.hips.position.copy(r.p); this.names.forEach((b, i) => this.bones[b].quaternion.copy(r.q[i])); }
  pose(n) { return this.poses[n] || (this.poses[n] = this.solve(typeof POSES[n] === 'function' ? POSES[n](this) : POSES[n])); }
  set(n) { this.now = this.pose(n); this.cur = { p: this.now.p.clone(), q: this.now.q.map(q => q.clone()) }; this.queue = []; this.write(this.cur); this.state = n; this.obj.updateMatrixWorld(true); }
  go(...seq) { this.queue = []; for (let i = 0; i < seq.length; i += 2) this.queue.push({ to: seq[i], d: seq[i + 1], t: 0 }); this.state = seq[seq.length - 2]; }
  nudge(b, x, y = 0, z = 0) { this.bones[b].quaternion.multiply(_nq.setFromEuler(_ne.set(x, y, z))); }
  kick(v) { this.kickV = v; }
  tick(dt, eye) {
    if (!this.cur) return; this.t += dt; const t = this.t, c = this.cur, k = this.queue && this.queue[0];
    if (k) { if (!k.from) k.from = { p: c.p.clone(), q: c.q.map(q => q.clone()) }; k.t = Math.min(1, k.t + dt / k.d); const e = k.t * k.t * (3 - 2 * k.t), T = this.pose(k.to); c.p.lerpVectors(k.from.p, T.p, e); c.q.forEach((q, i) => q.slerpQuaternions(k.from.q[i], T.q[i], e)); if (k.t >= 1) this.queue.shift(); }
    this.write(c); const br = Math.sin(t * Math.PI * 2 * this.breathRate), inh = br > 0; if (inh !== this.inh) { this.inh = inh; this.onBreath && this.onBreath(inh); }
    const tk = this.talking ? 1 : 0; this.tkA = lerp(this.tkA || 0, tk, Math.min(1, dt * 5)); /* small natural movement, more of it while talking */
    this.U.uBreath.value = br * this.breathAmp; this.nudge('chest', -br * this.breathAmp * 2.6 + noise3(t * .23, 2, 0) * .02, noise3(t * .19, 7, 0) * .025); this.nudge('spine', noise3(t * .17, 3, 1) * .012, 0, noise3(t * .15, 8, 1) * .012); this.nudge('neck', br * this.breathAmp * 1.6);
    this.nudge('head', noise3(t * .5, 1, 0) * .05 + this.nod * Math.sin(t * 7) * .12 + this.tkA * (noise3(t * 1.9, 4, 2) * .09), noise3(t * .4, 5, 0) * .07 + this.shake * Math.sin(t * 9) * .22 + this.tkA * noise3(t * 1.5, 6, 3) * .1, noise3(t * .3, 9, 0) * .03 + this.tkA * noise3(t * 1.2, 2, 5) * .05);
    for (const S of ['L', 'R']) for (let f = 1; f < 5; f++) this.bones[S + f + '0'] && this.bones[S + f + '0'].quaternion.multiply(_nq.setFromAxisAngle(this.H[S].curl, noise3(t * .6, f * 3, S === 'L' ? 1 : 9) * .09));
    if (this.kickV) { this.nudge('spine', this.kickV * .13); this.nudge('chest', this.kickV * .1); this.nudge('neck', -this.kickV * .12); this.kickV *= Math.exp(-dt * 9); if (Math.abs(this.kickV) < .01) this.kickV = 0; }
    /* pulled from behind around the waist: hips come back and up onto the toes, the body folds over the fist, the head whips after it */
    const pl = this.pl = lerp(this.pl || 0, this.pull || 0, Math.min(1, dt * 24)); this.pw = lerp(this.pw || 0, pl, Math.min(1, dt * 9)); this.U.uDent.value = clamp(pl, 0, 1) * .034;
    if (Math.abs(pl) + Math.abs(this.pw) > .004) { const B = this.bones, a = pl; B.hips.position.z -= a * .075; B.hips.position.y += a * .042; for (const s of ['L', 'R']) { this.nudge('th' + s, -a * .085); this.nudge('ft' + s, a * .37); } this.nudge('spine', a * .2); this.nudge('chest', a * .17); this.nudge('neck', this.pw * .16); this.nudge('head', this.pw * .24 - a * .06); this.nudge('upL', -this.pw * .16, 0, a * .1); this.nudge('upR', -this.pw * .16, 0, -a * .1); }
    /* face */
    this.blink = (this.blink ?? 2) - dt; if (this.blink < -.17) this.blink = rnd(1.4, 4.6); const cl = Math.max(this.eyesClosed, this.blink < 0 ? Math.sin(-this.blink / .17 * Math.PI) : 0), v = this.mouth, u = this.U.uSwell.value;
    if (this.talking) Voice.shape(this, dt); else for (const n in v) v[n] *= Math.exp(-dt * 13);
    const F = { ...v, blink: clamp(cl + u * .1), jaw: clamp(this.jaw * 1.9), browUp: clamp(this.worry * .75 + this.tkA * .25 * Math.max(0, noise3(t * 1.3, 1, 8))), browDown: this.pain * .6, squint: clamp(this.pain * .5 + u * .15), wide: clamp(this.worry * .35 - this.pain * .3 - cl), frown: clamp(this.worry * .3 + this.pain * .2) * (1 - this.tkA * .6), stretch: this.pain * .5 * (1 - this.tkA * .5), puff: u * .4 };
    for (const m of this.face) { const d = m.morphTargetDictionary, a = m.morphTargetInfluences; for (const n in F) if (n in d) a[d[n]] = F[n]; }
    if (eye) { const h = this.bones.head; h.updateWorldMatrix(true, false); const p = h.worldToLocal(_nv.copy(eye)).sub(_nw.set(0, this.U.uEyeL.value.y - this.J.head[1], this.U.uEyeL.value.z - this.J.head[2])), y = clamp(Math.atan2(p.x, Math.max(p.z, .02)), -.5, .5), x = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -.35, .4), w = 1 - this.eyesClosed, dart = Math.sin(t * .9) > .86 ? noise3(Math.floor(t * 1.5), 3, 3) * .25 : 0; this.ex = lerp(this.ex || 0, x * w, Math.min(1, dt * 8)); this.ey = lerp(this.ey || 0, (y + dart) * w, Math.min(1, dt * 11)); for (const b of ['eyL', 'eyR']) this.bones[b].quaternion.setFromEuler(_ne.set(this.ex, this.ey, 0)); }
  }
}
const THROAT = { rel: 'neck', t: [.105, 1.405, .135], d: [-.62, .7, -.25], n: [-.42, 0, -.9], k: [.75, -.6, .15], g: 'clutch' }, THROATR = { ...THROAT, t: [-.105, 1.405, .135], d: [.62, .7, -.25], n: [.42, 0, -.9], k: [-.75, -.6, .15] };
const DOWN = { t: [.27, .84, .03], d: [-.02, -1, .16], n: [-1, 0, 0], k: [.35, 0, -1] };
const POSES = {
  stand: { p: [0, .955, 0], leg: { t: [.115, .09, 0], f: [0, 0, 0] }, arm: DOWN },
  worried: { p: [0, .952, 0], spine: [.05, 0, 0], leg: { t: [.12, .09, 0], f: [0, 0, 0] }, armL: { t: [.29, .86, .05], d: [-.05, -1, .2], n: [-1, 0, 0], k: [.35, 0, -1] }, armR: { rel: 'chest', t: [-.17, 1.3, .24], d: [.8, .5, -.1], n: [.1, .1, -1], k: [-.5, -.9, 0] } },
  phone: { p: [.01, .954, 0], neck: [0, 0, .05], head: [0, 0, .04], leg: { t: [.12, .09, 0], f: [0, 0, 0] }, armL: { rel: 'spine', t: [.2, 1.03, .2], d: [-.9, .1, .15], n: [-.1, .2, -1], k: [.7, -.5, -.4] }, armR: { rel: 'head', t: [-.142, 1.54, .062], d: [.16, .96, -.2], n: [.95, -.15, .12], k: [-.7, -.8, .1], g: 'hold' } },
  sit: { p: [0, .565, 0], r: [.1, 0, 0], spine: [.16, 0, 0], chest: [.12, 0, 0], head: [-.12, 0, 0], leg: { t: [.14, .09, .4], k: [0, .7, .7], f: [0, 0, 0] }, armR: { ...THROATR, g: 'relaxed' }, armL: { t: [.17, .65, .35], d: [-.15, -.2, .95], n: [0, -1, -.15], k: [.8, -.2, -.6] } },
  slide: { p: [0, .13, .72], r: [-.35, 0, 0], spine: [.05, 0, 0], leg: { t: [.14, .085, 1.42], k: [0, 1, .3], f: [-1.1, 0, 0] }, arm: { t: [.33, .1, .45], d: [.3, -.1, .8], n: [0, -1, 0], k: [.6, .3, -.7], g: 'open' } },
  lie: { p: [0, .128, 1.1], r: [-Math.PI / 2, 0, 0], neck: [.1, 0, 0], leg: { t: [.13, .06, 1.965], k: [.15, 1, 0], f: [-1.3, 0, 0] }, arm: { t: [.36, .05, 1.08], d: [.12, -.02, 1], n: [-.5, -.85, 0], k: [1, .25, 0] } },
  lieup: { p: [0, .128, 1.1], r: [-Math.PI / 2, 0, 0], neck: [.1, 0, 0], leg: { t: [.12, .37, 1.88], k: [.1, 1, 0], f: [-1.05, 0, 0] }, arm: { t: [.36, .05, 1.08], d: [.12, -.02, 1], n: [-.5, -.85, 0], k: [1, .25, 0] } },
  choke: { p: [0, .945, -.01], r: [.08, 0, 0], spine: [.08, 0, 0], chest: [.06, 0, 0], neck: [-.03, 0, 0], leg: { t: [.15, .09, .01], f: [0, 0, 0] }, arm: THROAT },
  brace: { p: [0, .932, -.05], r: [.17, 0, 0], spine: [.13, 0, 0], chest: [.08, 0, 0], neck: [-.04, 0, 0], leg: { t: [.19, .09, .02], k: [.12, 0, 1], f: [0, 0, 0] }, armL: { ...THROAT, k: [1, .3, .15] }, armR: { rel: 'chest', t: [-.4, 1.27, .27], d: [-.25, .28, .9], n: [.1, -.95, .3], k: [-1, .25, -.2], g: 'clutch' } },
  lean: { p: [0, .915, -.13], r: [.5, 0, 0], spine: [.32, 0, 0], chest: [.2, 0, 0], neck: [-.1, 0, 0], leg: { t: [.16, .09, .02], f: [0, 0, 0] }, arm: THROAT },
  recover: { p: [0, .9, -.1], r: [.42, 0, 0], spine: [.2, 0, 0], neck: [-.1, 0, 0], head: [-.2, 0, 0], leg: { t: [.16, .09, .03], k: [.1, 0, 1], f: [0, 0, 0] }, arm: { t: [.17, .62, .23], d: [-.1, -.7, .6], n: [-.2, -.5, -.8], k: [.8, .1, -.5] } },
  hurt: { p: [0, .128, 0], r: [-Math.PI / 2, 0, 0], neck: [.32, 0, 0], head: [.14, 0, 0], legR: { t: [-.14, .06, .862], k: [-.1, 1, 0], f: [-1.25, 0, 0] }, legL: { t: [.17, .1, .56], k: [.1, 1, 0], f: [-.1, 0, 0] }, armL: { rel: 'spine', t: [.19, 1.06, .2], d: [-.93, -.2, .05], n: [-.05, 0, -1], k: [.9, -.3, -.2], g: 'clutch' }, armR: { t: [-.39, .05, -.12], d: [-.1, -.03, 1], n: [.5, -.85, 0], k: [-1, .25, 0], g: 'fist' } },
  limp: { p: [0, .128, 0], r: [-Math.PI / 2, 0, 0], neck: [0, .4, 0], leg: { t: [.15, .06, .862], k: [.2, 1, 0], f: [-1.4, 0, 0] }, arm: { t: [.43, .045, -.05], d: [.3, -.03, .9], n: [-.2, .95, 0], k: [1, .12, 0] } }
};
const CAST = {
  maya: { name: 'Maya', id: 'maya', model: 'maya', patient: true, parts: ['hair'] }, theo: { name: 'Theo', id: 'theo', model: 'theo', parts: ['hair'] }, daniel: { name: 'Daniel', id: 'daniel', model: 'daniel', patient: true, parts: ['hair'] },
  ana: { name: 'Ana', id: 'ana', model: 'ana', parts: [] }, sam: { name: 'Sam', id: 'sam', model: 'sam', patient: true, parts: [] }, riley: { name: 'Riley', id: 'riley', model: 'riley', parts: ['helmet'] }
};

/* ---------- the player's own hands: the same kind of model, posed once per grip ---------- */
const Hands = {
  async load() {
    const [g, c, n] = await Promise.all([Load.model('people/hands.glb'), Load.tex('people/theo_body.webp', 1), Load.tex('people/theo_body_n.webp', 0)]); const bones = {}, p = this.p = new Person({ name: 'hands' }); let mesh; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isBone) { bones[o.name] = o; } if (o.isSkinnedMesh) mesh = o; }); p.bones = bones; p.J = Object.fromEntries(Object.entries(bones).map(([k, b]) => [k, b.getWorldPosition(V()).toArray()])); p.fingers(); this.mesh = mesh; this.geo = {}; this.tex = c;
    this.bare = new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: .55 }); this.glove = new THREE.MeshStandardMaterial({ color: '#2c6fc9', roughness: .42, normalMap: n, normalScale: new THREE.Vector2(.5, .5) });
  },
  /* hand frame: y to the fingertips, z out of the palm, thumb to +x (right) or -x (left) */
  get(grip, side) {
    const k = grip + side; if (this.geo[k]) return this.geo[k]; const S = side > 0 ? 'R' : 'L', p = this.p, m = this.mesh, h = p.H[S]; for (const b in p.bones) p.bones[b].quaternion.identity(); p.grip(S, grip, (b, q) => p.bones[b].quaternion.copy(q)); m.parent.updateMatrixWorld(true); m.skeleton.update();
    const g = m.geometry, n = g.attributes.position.count, own = new Uint8Array(n), si = g.attributes.skinIndex, names = m.skeleton.bones.map(b => b.name), x = h.d.clone().cross(h.n).normalize(), M = new THREE.Matrix4().makeBasis(x, h.d, h.n).setPosition(...p.J['ha' + S]).invert(), P = new Float32Array(n * 3), v = V(); if (Math.sign(x.dot(h.side)) !== side) { /* mirrored basis guard */ }
    for (let i = 0; i < n; i++) { own[i] = g.attributes.position.getX(i) * (side > 0 ? -1 : 1) > 0 ? 1 : 0; if (own[i]) m.getVertexPosition(i, v).applyMatrix4(M).toArray(P, i * 3); }
    const I = [], s = g.index.array; for (let i = 0; i < s.length; i += 3) if (own[s[i]] && own[s[i + 1]] && own[s[i + 2]]) I.push(s[i], s[i + 1], s[i + 2]); const map = new Map(), Q = [], T = [], J = []; for (const i of I) { let j = map.get(i); if (j === undefined) { j = Q.length / 3; map.set(i, j); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); T.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); } J.push(j); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); o.setIndex(J); /* smooth normals across texture seams */
    o.computeVertexNormals(); const N = o.attributes.normal, w = new Map(), key = i => Q[i * 3].toFixed(4) + Q[i * 3 + 1].toFixed(4) + Q[i * 3 + 2].toFixed(4); for (let i = 0; i < N.count; i++) { const a = w.get(key(i)) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); w.set(key(i), a); } for (let i = 0; i < N.count; i++) { const a = w.get(key(i)), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return this.geo[k] = o;
  }
};
