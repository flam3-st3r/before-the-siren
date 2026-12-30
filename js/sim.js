'use strict';
/* Engine: rendering, hands (mouse, touch and VR), panels, coaching, scoring. */
const R = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor'); R.xr.setFoveation(1);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .03, 40), rig = new THREE.Group(); rig.add(cam); scene.add(rig);
const sun = new THREE.DirectionalLight('#fff', 2), fill = new THREE.HemisphereLight('#fff', '#888', 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(LITE ? 1024 : 2048); if (LITE) sun.shadow.autoUpdate = false;
Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: .5, far: 11 }); sun.shadow.normalBias = .014; sun.shadow.bias = -.0003; sun.shadow.radius = 5; scene.add(sun, sun.target, fill);
const fade = new THREE.Mesh(new THREE.SphereGeometry(.4, 24, 16), new THREE.MeshBasicMaterial({ color: '#0d1512', transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false })); fade.renderOrder = 900; fade.visible = false; cam.add(fade);
const fadeTo = async (v, ms) => { const a = fade.material.opacity, t0 = performance.now(); fade.visible = true; for (; ;) { const t = clamp((performance.now() - t0) / ms); fade.material.opacity = lerp(a, v, t); if (t >= 1) break; await new Promise(r => setTimeout(r, 16)); } fade.visible = v > 0; };

/* ---------- worlds: one per emergency, made once ---------- */
const worlds = {};
async function loadWorld(id, note) {
  if (worlds[id]) return worlds[id];
  const D = SCEN[id], w = { id, g: new THREE.Group(), items: {}, hots: [] }; let n = 0; const step = () => note && note(Math.min(1, ++n / 7));
  step(); await new Promise(r => setTimeout(r, 20)); await PLACES[D.world](w.g, w); w.envTex = await envMap(w.hdr); mergeStatic(w.g, [w.clock, w.stop, w.blade, ...(w.flames || [])]); step(); await new Promise(r => setTimeout(r));
  w.pt = await new Person(CAST[D.patient]).build(step); w.hp = await new Person(CAST[D.helper]).build(step);
  w.g.add(w.pt.obj, w.hp.obj); w.pt.obj.position.set(...D.patientAt); w.hp.obj.position.set(...D.helperAt); w.hp.obj.rotation.y = D.helperYaw;
  w.phone = GEAR.phone(); w.hp.bones.haR.add(w.phone); { const h = w.hp.H.R, M = new THREE.Matrix4().makeBasis(h.d.clone().cross(h.n).normalize(), h.d, h.n); M.setPosition(h.d.clone().multiplyScalar(.075).addScaledVector(h.n, .032)); w.phone.applyMatrix4(M); }
  await D.build(w); worlds[id] = w; w.g.visible = false; scene.add(w.g); resetWorld(w); return w;
}
function addItem(w, id, obj, name, p, r = [0, 0, 0], o = {}) { const it = { id, obj, name, r: o.r || .07, home: { p: V(...p), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)) }, hold: o.hold || 'palm', off: o.off || .02, ...o }; obj.traverse(m => m.userData.item = it); w.g.add(obj); w.items[id] = it; it.w = w; return it; }
function sendHome(it) { it.w.g.attach(it.obj); it.obj.position.copy(it.home.p); it.obj.quaternion.copy(it.home.q); it.obj.scale.setScalar(1); it.held = null; it.used = false; it.obj.visible = true; }
function resetWorld(w) { const D = SCEN[w.id]; Object.values(w.items).forEach(sendHome); w.phone.visible = false; for (const p of [w.pt, w.hp]) { Object.values(p.U).forEach(u => { if (typeof u.value === 'number') u.value = 0; }); Object.assign(p, { wheeze: 0, jaw: 0, breathRate: .27, breathAmp: .006, eyesClosed: 0, shake: 0, nod: 0, pain: 0, worry: 0, talking: false }); } w.hp.set('worried'); D.reset(w); }
let W = null;
function showWorld(w) { if (W && W !== w) W.g.visible = false; W = w; w.g.visible = true; sun.color.set(w.sun[0]); sun.intensity = w.sun[1]; sun.position.set(...w.sun[2]).multiplyScalar(1.15); sun.target.position.set(...w.sun[3]); fill.color.set(w.fill[0]); fill.groundColor.set(w.fill[1]); fill.intensity = w.fill[2]; scene.environment = w.envTex; scene.environmentIntensity = w.env * .5 / Math.max(.02, w.envTex.userData.avg); R.toneMappingExposure = w.exp; scene.background = new THREE.Color(w.bg); }

/* ---------- hands ---------- */
class Hand {
  constructor(side) {
    this.side = side; this.obj = new THREE.Group(); this.mesh = {}; this.pos = V(); this.prev = V(); this.vel = V(); this.grip = this.trig = false; this.held = null;
    const h = this.holder = new THREE.Group(), s = side; h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -s), V(0, -1, 0), V(-s, 0, 0))); this.cuff = mk(cuffGeo, Hand.sleeveMat, 0, -.05, 0, h, { rx: Math.PI }); this.cuff.scale.y = .16; h.position.copy(V(0, .066, .026).applyQuaternion(h.quaternion).negate()); this.obj.add(h);
  }
  show(k) { if (!Hands.mesh) return; if (!this.mesh[k]) { this.mesh[k] = new THREE.Mesh(Hands.get(k, this.side), Hand.mat); this.mesh[k].castShadow = this.mesh[k].receiveShadow = true; this.holder.add(this.mesh[k]); } for (const m in this.mesh) this.mesh[m].visible = m === k; }
  /* hold the visible hand at a place in the world (null: back in your own hand) */
  snap(p, q) { const h = this.holder; if (!this.base) this.base = { p: h.position.clone(), q: h.quaternion.clone() }; if (!p) { if (this.snapped) { h.position.copy(this.base.p); h.quaternion.copy(this.base.q); this.snapped = false; } return; } this.snapped = true; const w = this.obj.getWorldQuaternion(new THREE.Quaternion()).invert(); h.quaternion.copy(w.clone().multiply(q).multiply(this.base.q)); h.position.copy(this.obj.worldToLocal(p.clone().add(this.base.p.clone().applyQuaternion(q)))); h.updateMatrixWorld(true); }
  sync(dt) { this.obj.getWorldPosition(this.pos); if (dt > 0) { this.vel.lerp(_v1.copy(this.pos).sub(this.prev).divideScalar(dt), .55); } this.prev.copy(this.pos); }
  buzz(a = .5, ms = 40) { try { this.pad?.hapticActuators?.[0]?.pulse(a, ms); } catch { /* no vibration */ } }
}
Hand.sleeveMat = paintMat('#24435a', .85); const cuffGeo = lathe([[0, -.012], [.034, -.012], [.039, -.006], [.04, .012], [.046, .5], [.055, 1], [0, 1.02]], 40);
let desk2 = null; /* second hand on a screen, only for two-handed grips */
const _v1 = V(), _v2 = V(), _v3 = V(), _q1 = new THREE.Quaternion(), _m1 = new THREE.Matrix4();
Hand.gloves = on => { Hand.mat = on ? Hands.glove : Hands.bare; for (const h of [...vrHands, desk, desk2]) for (const k in h.mesh) h.mesh[k].material = Hand.mat; };
const vrHands = [new Hand(-1), new Hand(1)], desk = new Hand(1); scene.add(desk.obj); desk.obj.visible = false; desk.isDesk = true; desk.cuff.visible = false; const arm = mk(cuffGeo, Hand.sleeveMat, 0, 0, 0, scene); arm.visible = false; arm.frustumCulled = false;
desk2 = new Hand(-1); desk2.cuff.visible = false; desk2.obj.visible = false; scene.add(desk2.obj);
const ray = new THREE.Raycaster(), inVR = () => R.xr.isPresenting;
const hands = () => inVR() ? vrHands : [desk];
const HOLD = { rod: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), palm: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2) };
function grab(h, it) {
  if (h.held) drop(h); if (it.held) it.held.held = null; it.held = h; h.held = it; h.obj.add(it.obj);
  const q = HOLD[it.hold].clone(); if (it.hold === 'palm' && h.side < 0) q.invert(); it.obj.quaternion.copy(q); it.obj.position.set(it.hold === 'palm' ? -h.side * it.off : 0, 0, 0); if (it.gripAt) it.obj.position.add(_v1.copy(it.gripAt).applyQuaternion(q).negate());
  h.buzz(.4, 30); Snd.cloth(h.pos); if (S) { S.def.grab?.(S, it, h); S.refresh(); }
}
function drop(h) { const it = h.held; if (!it) return; h.held = null; it.held = null; if (S && S.def.drop?.(S, it, h)) return; sendHome(it); S && S.refresh(); }

/* mouse and touch */
const M = { x: 0, y: 0, down: false, look: false, over: null, dx: 0, dy: 0, sx: 0, sy: 0, wind: 0, strike: 0, seen: false };
const view = { yaw: 0, pitch: 0, pos: V(0, 1.6, 3), from: null, t: 1 };
const el = R.domElement;
function mouseRay() { ray.setFromCamera(_v2.set(M.x, M.y, 0), cam); return ray.ray; }
function pick() {
  mouseRay(); const r = ray.ray; let best = null, bd = 1e9;
  for (const it of Object.values(W.items)) { if (it.held || it.used || !it.obj.visible) continue; it.obj.getWorldPosition(_v1); if (it.mid) _v1.y += it.mid; const d = r.distanceToPoint(_v1), z = _v1.distanceTo(r.origin); if (d < it.r && z + d * 3 < bd) { bd = z + d * 3; best = { item: it, z }; } }
  for (const h of W.hots) { if (h.on && !h.on()) continue; h.at(_v1); const d = r.distanceToPoint(_v1), z = _v1.distanceTo(r.origin) - .1; if (d < h.r && z + d * 3 < bd) { bd = z + d * 3; best = { hot: h, z }; } }
  const hit = ray.intersectObjects([...W.pt.proxies, ...W.hp.proxies], false)[0];
  let body = hit && { person: hit.object.userData.person, zone: hit.object.userData.zone, point: hit.point.clone(), n: hit.face.normal.clone().transformDirection(hit.object.matrixWorld) };
  if (S && S.def.deskBody) body = S.def.deskBody(S, r, body) || body;
  if (best && (!body || best.z < body.point.distanceTo(r.origin) + .16)) return { ...best, body }; return body ? { body } : null;
}
el.addEventListener('pointermove', e => { const b = el.getBoundingClientRect(); M.seen = true; M.dx += e.movementX || 0; M.dy += e.movementY || 0; const px = e.clientX, py = e.clientY; if (M.look) { view.yaw -= (px - M.px) * .0032; view.pitch = clamp(view.pitch - (py - M.py) * .0032, -1.35, 1.2); } M.px = px; M.py = py; M.x = (px - b.left) / b.width * 2 - 1; M.y = 1 - (py - b.top) / b.height * 2; });
el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('pointerdown', e => {
  if (App.view !== 'sim' || inVR() || !W) return; Snd.start(); try { el.setPointerCapture(e.pointerId); } catch { /* pen or test input */ } const b = el.getBoundingClientRect(); M.x = (e.clientX - b.left) / b.width * 2 - 1; M.y = 1 - (e.clientY - b.top) / b.height * 2; M.px = e.clientX; M.py = e.clientY; M.seen = true;
  if (e.button === 2 || !S || !S.live) { M.look = true; return; }
  M.over = pick(); M.sx = e.clientX; M.sy = e.clientY; const o = M.over;
  if (!o) { M.look = true; return; }
  if (o.item) { grab(desk, o.item); return; }
  if (o.hot && !(desk.held && o.hot.free !== true && !o.hot.needs)) { if (!o.hot.needs || desk.held?.id === o.hot.needs) { M.hot = o.hot; o.hot.act(S, desk); return; } }
  if (o.body) { M.down = true; desk.grip = desk.trig = true; M.body = o.body; if (!desk.held) S.def.touch?.(S, { ...o.body, hand: desk }); } else M.look = true;
});
const up = () => { M.look = false; M.down = false; desk.grip = desk.trig = false; if (M.hot) { M.hot.end?.(S, desk); M.hot = null; } if (M.wind > .02) { M.strike = M.wind; M.wind = 0; } };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
addEventListener('keydown', e => {
  if (App.view !== 'sim' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase();
  if (S?.talk && '123'.includes(k)) { S.talk.opts[+k - 1]?.pick(); return; }
  if (k === 'q' || k === 'escape') { if (desk.held) drop(desk); return; } if (k === 'e') { S?.def.use?.(S, desk); return; }
  const i = '1234'.indexOf(k); if (i >= 0 && S && S.def.stations[i]) goTo(S.def.stations[i]);
  keys[k] = true;
}); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); const keys = {};
function goTo(st, snap) {
  const to = V(st.p[0], st.h, st.p[1]), d = V(...st.look).sub(to), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); if (S) S.station = st;
  if (inVR()) { const q = st.vr || st.p, e = V(...(st.vlook || st.look)); placeVR(q[0], q[1], Math.atan2(q[0] - e.x, q[1] - e.z), st.h < 1.2); return; }
  if (snap) { view.pos.copy(to); view.yaw = yaw; view.pitch = pitch; view.t = 1; } else { let y = yaw; while (y - view.yaw > Math.PI) y -= 2 * Math.PI; while (y - view.yaw < -Math.PI) y += 2 * Math.PI; Object.assign(view, { from: view.pos.clone(), to, y0: view.yaw, y1: y, p0: view.pitch, p1: pitch, t: 0 }); }
  hud.stations();
}
const orient = (kind, n, eye, out) => { /* hand direction for the mouse hand */
  const t = _v3.copy(eye).addScaledVector(n, -eye.dot(n)).normalize(); if (t.lengthSq() < .1) t.set(0, 0, 1);
  const X = V(), Y = t.clone(), Z = V(); if (kind === 'rod') { Z.copy(n).negate(); X.crossVectors(Y, Z); } else if (kind === 'fist') { Z.copy(n); X.crossVectors(Y, Z); } else { X.copy(n); Z.crossVectors(X, Y); } return out.setFromRotationMatrix(_m1.makeBasis(X.normalize(), Y, Z.normalize()));
};
function deskTick(dt) {
  const u = view; if (u.t < 1) { u.t = Math.min(1, u.t + dt / .85); const e = u.t * u.t * (3 - 2 * u.t); u.pos.lerpVectors(u.from, u.to, e); u.yaw = lerp(u.y0, u.y1, e); u.pitch = lerp(u.p0, u.p1, e); }
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), r = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  if (f || r) { u.t = 1; u.pos.x = clamp(u.pos.x + (-Math.sin(u.yaw) * f + Math.cos(u.yaw) * r) * dt * 1.7, -3.8, 3.8); u.pos.z = clamp(u.pos.z + (-Math.cos(u.yaw) * f - Math.sin(u.yaw) * r) * dt * 1.7, -2.4, 3.6); }
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); cam.position.copy(u.pos); cam.rotation.set(u.pitch, u.yaw, 0, 'YXZ'); cam.updateMatrixWorld(true);
  if (!S || !S.live || !M.seen) { desk.obj.visible = arm.visible = false; desk.sync(dt); return; }
  if (!M.down && !M.hot) M.over = pick(); let o = M.over, b = o && o.body; const it = desk.held;
  if (M.down) { const n = pick(); if (n && n.body && (it || !M.lock)) b = n.body; else b = M.body; if (M.lock) b = M.body; if (n && n.body) M.body = M.lock ? M.body : n.body; }
  const eye = _v1.copy(cam.position), P = V(), q = _q1; let kind = it ? it.hold : 'palm', shape = it ? (it.hold === 'rod' ? 'hold' : 'relaxed') : 'open', vis = !!(it || (b && b.person === W.pt)) && !(M.hot || (o && o.hot));
  const g = S.def.gesture?.(S, b); if (g === 'pull' && !it) { kind = 'fist'; shape = 'fist'; }
  if (b && (b.person === W.pt || it)) {
    const to = eye.sub(b.point).normalize().clone(), hov = it ? it.hover || .06 : .075, con = it ? it.contact ?? .014 : .02; orient(kind, b.n, to, q); let d = M.down ? con : hov;
    if (g === 'strike' && !it) { if (M.down) { M.wind = Math.min(.34, M.wind + dt * .62); d = .07 + M.wind; } else if (M.strike > 0) { M.sp = (M.sp ?? M.strike) - dt * (1.1 + M.strike * 7.5); d = .07 + M.sp; if (d < -.005) { M.strike = 0; M.sp = null; d = 0; } } } else { M.wind = 0; M.strike = 0; }
    P.copy(b.point).addScaledVector(b.n, d); if (g === 'pull' && M.down) { M.lock = true; const k = clamp((M.sy - M.py) * .0011, -.01, .13); P.addScaledVector(b.n, -k * .75).addScaledVector(b.up || V(0, 1, 0), k * .8); } else M.lock = false;
    if (it && it.gripAt) { /* item already offset in the hand */ }
    if (it && it.tipLen) P.addScaledVector(b.n, it.tipLen);
  } else { M.lock = false; mouseRay(); P.copy(ray.ray.origin).addScaledVector(ray.ray.direction, .52); if (P.y < .06) P.y = .06; orient(kind, V(0, 1, 0), eye.sub(P).normalize().clone(), q); if (M.strike > 0) { M.strike = 0; M.sp = null; } }
  desk.obj.visible = vis; const k = (g === 'strike' && M.strike > 0) || M.lock ? 1 : 1 - Math.exp(-dt * 26); if (desk.fresh || !desk.obj.visible) { desk.obj.position.copy(P); desk.obj.quaternion.copy(q); } desk.obj.position.lerp(P, k); desk.obj.quaternion.slerp(q, k); desk.show(shape); desk.obj.updateMatrixWorld(true); desk.sync(dt);
  arm.visible = vis; if (vis) { desk.holder.localToWorld(arm.position.set(0, -.045, 0)); const e = V(.3, -.66, -.14).applyQuaternion(cam.quaternion).add(cam.position).sub(arm.position), l = e.length(); arm.scale.set(.92, Math.max(.2, l), .92); arm.quaternion.setFromUnitVectors(V(0, 1, 0), e.normalize()); }
}

/* ---------- VR ---------- */
const ctl = [0, 1].map(i => {
  const aim = R.xr.getController(i), grip = R.xr.getControllerGrip(i); rig.add(aim, grip); const line = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0025, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55 })); line.visible = false; aim.add(line); const c = { aim, grip, line, hand: null };
  aim.addEventListener('connected', e => { const h = vrHands[e.data.handedness === 'left' ? 0 : 1]; c.hand = h; h.ctl = c; h.pad = e.data.gamepad; h.src = e.data; grip.add(h.obj); h.obj.position.set(0, 0, 0); h.obj.quaternion.identity(); h.show('open'); h.obj.visible = true; });
  aim.addEventListener('disconnected', () => { if (c.hand) c.hand.obj.visible = false; });
  aim.addEventListener('selectstart', () => c.hand && vrPress(c, 'trig')); aim.addEventListener('selectend', () => c.hand && vrRelease(c, 'trig')); aim.addEventListener('squeezestart', () => c.hand && vrPress(c, 'grip')); aim.addEventListener('squeezeend', () => c.hand && vrRelease(c, 'grip')); return c;
});
const setRay = c => { c.aim.getWorldPosition(_v1); c.aim.getWorldDirection(_v2).negate(); ray.set(_v1, _v2); return ray.ray; };
function nearItem(h, reach = .07) { let b = null, d = 9; for (const it of Object.values(W.items)) { if (it.held === h || it.used || !it.obj.visible) continue; it.obj.getWorldPosition(_v1); if (it.mid) _v1.y += it.mid; const q = _v1.distanceTo(h.pos) - it.r; if (q < reach && q < d) { d = q; b = it; } } return b; }
function farItem(c) { const r = setRay(c); let b = null, s = .12; for (const it of Object.values(W.items)) { if (it.held || it.used || !it.obj.visible) continue; it.obj.getWorldPosition(_v3); if (it.mid) _v3.y += it.mid; const z = _v3.distanceTo(r.origin), a = r.distanceToPoint(_v3) / Math.max(z, .3); if (z < 2.6 && a < s) { s = a; b = it; } } return b; }
function zoneNear(h) { let best = null, d = .17; for (const n in W.pt.anchors) { const q = W.pt.at(n, _v1).distanceTo(h.pos); if (q < d) { d = q; best = n; } } return best && { person: W.pt, zone: best.startsWith('shoulder') ? 'shoulder' : best === 'breast' ? 'chest' : best === 'face' || best === 'mouth' ? 'head' : best, point: h.pos.clone(), n: W.pt.dir(best, V()), hand: h }; }
const panels = [];
function panelHit(c) { const r = setRay(c); let b = null; for (const p of panels) if (p.mesh.visible) { const i = ray.intersectObject(p.mesh, false)[0]; if (i && (!b || i.distance < b.i.distance)) b = { p, i, btn: p.at(i.uv) }; } return b; }
function vrPress(c, k) {
  const h = c.hand; h[k] = true; Snd.start(); const ph = panelHit(c); if (ph && ph.btn) { ph.btn.cb(); h.buzz(.3, 20); return; } if (!S || !S.live) return;
  const hot = W.hots.filter(q => (!q.on || q.on()) && q.at(_v1).distanceTo(h.pos) < q.r + .05).sort((a, b) => a.at(_v1).distanceTo(h.pos) - b.at(_v2).distanceTo(h.pos))[0]; if (hot) { h.hot = hot; hot.act(S, h); return; }
  if (!h.held) { const n = nearItem(h); if (n) { grab(h, n); h.gk = k; return; } const z = zoneNear(h); if (z) { S.def.touch?.(S, z); return; } }
  else { if (k !== h.gk) S.def.use?.(S, h); return; }
  setRay(c); const hit = ray.intersectObjects([...W.pt.proxies, ...W.hp.proxies], false)[0], f = farItem(c), fz = f && f.obj.getWorldPosition(_v3).distanceTo(ray.ray.origin);
  if (f && (!hit || fz < hit.distance + .1)) { grab(h, f); h.gk = k; return; } if (hit && hit.distance > .25) S.def.touch?.(S, { person: hit.object.userData.person, zone: hit.object.userData.person === W.hp || hit.distance > .6 ? 'head' : hit.object.userData.zone, point: hit.point.clone(), n: V(0, 1, 0), hand: h });
}
function vrRelease(c, k) { const h = c.hand; h[k] = false; if (h.hot) { h.hot.end?.(S, h); h.hot = null; } if (h.held && h.gk === k) drop(h); }
const spot = new THREE.Mesh(new THREE.RingGeometry(.16, .2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthTest: false })); spot.visible = false; scene.add(spot);
const arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(90), 3)), new THREE.LineBasicMaterial({ color: '#ffffff' })); arc.frustumCulled = false; arc.visible = false; scene.add(arc);
const vr = { kneel: false, turned: false, aim: null, k: 0 };
function placeVR(x, z, yaw, kneel) { rig.rotation.set(0, 0, 0); rig.position.set(0, 0, 0); rig.updateMatrixWorld(true); const e = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ'); if (yaw !== undefined) rig.rotation.y = yaw - e.y; const o = V(cam.position.x, 0, cam.position.z).applyAxisAngle(V(0, 1, 0), rig.rotation.y); rig.position.set(x - o.x, 0, z - o.z); if (kneel !== undefined) vr.kneel = kneel && cam.position.y > 1.25; S && setTimeout(() => S.refresh(), 60); }
function vrTick(dt) {
  vr.k += ((vr.kneel ? -.55 : 0) - vr.k) * Math.min(1, dt * 7); rig.position.y = vr.k; rig.updateMatrixWorld(true); const head = cam.getWorldPosition(V());
  for (const c of ctl) {
    const h = c.hand; if (!h) continue; h.sync(dt); const it = h.held; h.show(it ? (it.hold === 'rod' ? 'hold' : 'relaxed') : h.grip ? 'fist' : 'open');
    const ph = panelHit(c); for (const p of panels) if (p.mesh.visible) p.setHover(c, ph && ph.p === p ? ph.btn : null); let L = ph ? ph.i.distance : 0; if (!L && S && S.live && !it) { const f = !nearItem(h) && farItem(c); if (f) L = f.obj.getWorldPosition(_v1).distanceTo(ray.ray.origin); else { setRay(c); const q = ray.intersectObjects([...W.pt.proxies, ...W.hp.proxies], false)[0]; if (q && q.distance > .4) L = q.distance; } } c.line.visible = L > .05; c.line.scale.z = L;
    const ax = h.src?.gamepad?.axes, bt = h.src?.gamepad?.buttons; if (!ax) continue; const sx = ax[2] || 0, sy = ax[3] || 0;
    if (Math.abs(sx) > .7 && Math.abs(sy) < .6) { if (!h.turned) { h.turned = true; const y = new THREE.Euler().setFromQuaternion(cam.getWorldQuaternion(_q1), 'YXZ').y; placeVR(head.x, head.z, y - Math.sign(sx) * Math.PI / 6); } } else if (Math.abs(sx) < .3) h.turned = false;
    if (sy < -.6) { h.tp = true; setRay(c); const v = ray.ray.direction.clone().multiplyScalar(5.2), p = ray.ray.origin.clone(), a = arc.geometry.attributes.position; let hit = null; for (let i = 0; i < 30; i++) { a.setXYZ(i, p.x, p.y, p.z); if (!hit) { v.y -= 9.8 * .04; p.addScaledVector(v, .04); if (p.y <= .02) { p.y = .02; hit = p.clone(); } } } a.needsUpdate = true; arc.visible = true; vr.aim = hit && Math.abs(hit.x) < 4 && Math.abs(hit.z) < 3.8 ? hit : null; spot.visible = !!vr.aim; if (vr.aim) spot.position.copy(vr.aim); }
    else if (h.tp && sy > -.3) { h.tp = false; arc.visible = spot.visible = false; if (vr.aim) { const n = S && S.def.stations.find(s => Math.hypot((s.vr || s.p)[0] - vr.aim.x, (s.vr || s.p)[1] - vr.aim.z) < .42); if (n) goTo(n); else placeVR(vr.aim.x, vr.aim.z); Snd.cloth(); } vr.aim = null; }
    const by = bt && bt[5]?.pressed; if (by && !h.by) vr.kneel = !vr.kneel; h.by = by;
  }
  /* good places to stand: all of them while you aim, and in Training the one you need next */
  const need = S && S.live && !S.cert && !S.over ? S.def.where?.(S) : -1; if (S) S.def.stations.forEach((s, i) => { const m = feet[i] ||= footmark(), q = s.vr || s.p, far = Math.hypot(q[0] - head.x, q[1] - head.z) > .5; m.visible = far && (arc.visible || i === need); m.position.set(q[0], .012, q[1]); const e = s.vlook || s.look; m.rotation.y = Math.atan2(q[0] - e[0], q[1] - e[2]); m.children.forEach(c => c.material.color.set(i === need ? '#00c27a' : '#ffffff')); }); for (let i = S ? S.def.stations.length : 0; i < feet.length; i++) feet[i].visible = false;
  cap3.tick(head);
}
const feet = []; function footmark() { const g = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false }); g.add(new THREE.Mesh(new THREE.RingGeometry(.27, .3, 56).rotateX(-Math.PI / 2), mt)); for (const s of [-1, 1]) { const f = new THREE.Shape(); f.absellipse(s * .085, .05, .043, .075, 0, 7); g.add(new THREE.Mesh(new THREE.ShapeGeometry(f, 20).rotateX(-Math.PI / 2), mt)); const h = new THREE.Shape(); h.absellipse(s * .08, -.075, .033, .038, 0, 7); g.add(new THREE.Mesh(new THREE.ShapeGeometry(h, 16).rotateX(-Math.PI / 2), mt)); } g.visible = false; scene.add(g); return g; }
/* ---------- flat panels inside VR ---------- */
class Panel {
  constructor(w, h, res = 1100) { [this.c, this.x] = canvas(Math.round(w * res), Math.round(h * res)); this.w = this.c.width; this.h = this.c.height; this.t = tex(this.c); this.t.generateMipmaps = true; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false, transparent: true })); this.mesh.visible = false; this.mesh.renderOrder = 20; scene.add(this.mesh); this.btns = []; this.hov = new Map(); panels.push(this); }
  at(uv) { const x = uv.x * this.w, y = (1 - uv.y) * this.h; return this.btns.find(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) || null; }
  setHover(c, b) { const a = this.hov.get(c), same = a && b ? a.x === b.x && a.y === b.y : a === b || (!a && !b); if (same) return; this.hov.set(c, b); this.draw(); if (b) c.hand.buzz(.12, 10); if (b?.say) Voice.read(b.say); else if (a?.say) Voice.hush(); }
  set(fn) { this.fn = fn; this.hov.clear(); this.draw(); this.mesh.visible = inVR(); }
  hide() { this.mesh.visible = false; }
  draw() { const x = this.x; x.clearRect(0, 0, this.w, this.h); this.btns = []; x.fillStyle = '#ffffff'; x.fillRect(0, 0, this.w, this.h); this.fn && this.fn(x, this.w, this.h, this); this.t.needsUpdate = true; }
  text(s, x, y, size, weight = 600, color = '#17211d', max = this.w - x - 40, lh = 1.3) { const c = this.x; c.font = `${weight} ${size}px Overpass, Arial`; c.fillStyle = color; c.textBaseline = 'alphabetic'; let l = ''; for (const w of String(s).split(' ')) { if (c.measureText(l + w).width > max && l) { c.fillText(l, x, y); y += size * lh; l = ''; } l += w + ' '; } c.fillText(l, x, y); return y + size * lh; }
  button(s, x, y, w, h, cb, main) { const b = { x, y, w, h, cb, say: this.say }, on = [...this.hov.values()].some(q => q && q.x === x && q.y === y), c = this.x; this.btns.push(b); c.fillStyle = main ? (on ? '#0a5c40' : '#00784d') : on ? '#cfe5db' : '#eaf1ed'; c.fillRect(x, y, w, h); this.text(s, x + 26, y + h / 2 + 12, 34, 700, main ? '#fff' : '#17211d', w - 40, 1.1); }
  face(p, y = 0) { this.mesh.position.copy(p); const h = cam.getWorldPosition(_v1); this.mesh.lookAt(h.x, lerp(p.y, h.y, .8), h.z); }
}
const coach3 = new Panel(.7, .5), talk3 = new Panel(.86, .5), menu3 = new Panel(1.1, .78, 1000), cap3 = new Panel(.86, .1); cap3.mesh.material.opacity = .94;
cap3.tick = head => { const m = cap3.mesh; if (!m.visible) return; if (performance.now() > cap3.until) { m.visible = false; return; } const f = cam.getWorldDirection(_v2); const p = head.clone().addScaledVector(f, 1.25); p.y -= .36; m.position.lerp(p, m.position.distanceTo(p) > 1 ? 1 : .08); m.lookAt(head); };
const ahead = (dist, side = 0, y = 0) => { const h = cam.getWorldPosition(V()), f = cam.getWorldDirection(V()); f.y = 0; f.normalize(); return h.addScaledVector(f, dist).add(V(-f.z, 0, f.x).multiplyScalar(side)).add(V(0, y, 0)); };

/* ---------- coaching marks (Training only) ---------- */
const ring = new THREE.Group(); { const t = new THREE.Mesh(new THREE.TorusGeometry(.052, .0042, 14, 64), new THREE.MeshBasicMaterial({ color: '#00c27a', transparent: true, opacity: .95, depthTest: false })), t2 = t.clone(); t2.material = t.material.clone(); t.renderOrder = t2.renderOrder = 30; ring.add(t, t2); ring.pulse = t2; } ring.visible = false; scene.add(ring);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(.018, .05, 28), new THREE.MeshBasicMaterial({ color: '#00c27a', transparent: true, opacity: .95, depthTest: false })); arrow.renderOrder = 31; arrow.visible = false; scene.add(arrow);
function markTick(t) {
  const m = S && S.live && S.mode === 'training' && !S.talk && S.def.mark?.(S); ring.visible = !!m; arrow.visible = !!(m && m.dir); if (!m) return;
  ring.position.copy(m.p); ring.lookAt(cam.getWorldPosition(_v1)); const s = m.s || 1, k = (t * .9) % 1; ring.scale.setScalar(s); ring.pulse.scale.setScalar(1 + k * .7); ring.pulse.material.opacity = .8 * (1 - k);
  if (m.dir) { arrow.position.copy(m.p).addScaledVector(m.dir, -.16 + .11 * ((t * 1.3) % 1)); arrow.quaternion.setFromUnitVectors(V(0, 1, 0), m.dir); }
}

/* ---------- a run ---------- */
let S = null;
class Session {
  constructor(id, mode, blind) { Object.assign(this, { id, mode, blind, def: SCEN[id], w: worlds[id], t: 0, done: {}, errs: [], live: false, over: false, mem: {}, timers: [], when: Date.now(), input: inVR() ? 'VR' : 'Screen' }); this.cert = mode === 'cert'; }
  steps() { return this.def.steps.filter(s => !s.if || s.if(this)); }
  next() { return this.steps().find(s => !this.done[s.id]); }
  is(id) { return !!this.done[id]; }
  complete(id, q = 1, m = [], note = '') {
    if (this.done[id] || this.over) return; this.done[id] = { t: this.t, q: clamp(q), m, note }; hands().forEach(h => h.buzz(.7, 60));
    if (!this.cert) { const tx = note || this.def.steps.find(s => s.id === id).done || 'Done.'; Snd.good(); if (hud.main) hud.main.done = true; Voice.drop(); Voice.say('coach', tx, { show: () => hud.toast(shown('coach', tx), q >= .7 ? 'good' : 'fix') }); } this.refresh();
  }
  mistake(text, sev = .12, crit = false) { if (this.over || this.errs.some(e => e.text === text && this.t - e.t < 6)) return; this.errs.push({ t: this.t, text, sev, crit }); hands().forEach(h => h.buzz(1, 160)); if (!this.cert) { Snd.bad(); Voice.say('coach', text, { urgent: true, show: () => hud.toast(shown('coach', text), 'bad') }); } }
  /* the coach counts along; the panel shows this step even if you began before it was explained */
  count(n) { const s = this.next(); if (s && (!hud.main || hud.main.id !== s.id || hud.main.done)) hud.setMain(s); Voice.say('coach', 'count ' + 'abcde'[n - 1], { urgent: true, show: () => { hud.fb = null; $('#toast').hidden = true; hud.coach(); } }); }
  after(s, fn) { this.timers.push({ at: this.t + s, fn }); }
  say(who, text, later) { const w = this.w, p = who === 'pt' ? w.pt : who === 'hp' ? w.hp : null, n = p ? p.name : '911', id = p ? p.P.id : 'call'; this.quiet = 0; Voice.say(id, text, { later, person: p, phone: !p, at: p ? null : w.hp.at('wristR', V()), if: () => S === this, show: d => hud.caption(n, shown(id, text), d ? d * 1000 + 500 : undefined) }); }
  ask(who, opts) {
    if (this.talk) this.talk = null; const o = opts.map(v => ({ ...v, t: shown('you', v.t), key: v.t })); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    o.forEach(v => v.pick = () => { Voice.hush(); this.closeTalk(); hud.caption('You', v.t); v.f(this); this.refresh(); }); this.talk = { who, opts: o }; hud.talk(this.talk);
  }
  closeTalk() { this.talk = null; hud.talk(null); }
  refresh() { hud.coach(); }
  tick(dt) {
    if (!this.live) return; this.t += dt; for (const q of this.timers.filter(q => q.at <= this.t)) { this.timers.splice(this.timers.indexOf(q), 1); if (!this.over) q.fn(); } if (!this.over) this.def.tick(this, dt); hud.time(); if (!this.over) hud.explain(dt); /* people speak up on their own when it is quiet */ this.quiet = Voice.busy() || this.talk ? 0 : (this.quiet || 0) + dt; if (this.quiet > (this.cert ? 7 : 11) && !this.over && this.def.idle) { const L = this.def.idle.filter(l => !this.mem['i' + l[1]] && l[2](this)); if (L.length) { const l = L[Math.floor(Math.random() * L.length)]; this.mem['i' + l[1]] = 1; this.say(l[0], l[1]); } else this.quiet = 0; }
  }
  async skip(text, fn) { this.live = false; this.closeTalk(); hands().forEach(drop); await fadeTo(1, 700); $('#jump').textContent = text; $('#jump').hidden = false; hud.caption('', text, 3000); Voice.stop(); Voice.say('coach', 'five minutes later'); fn(); await new Promise(r => setTimeout(r, 1900)); $('#jump').hidden = true; await fadeTo(0, 700); this.live = true; this.refresh(); }
  score() {
    const st = this.steps(), k = this.cert ? 1 : 2; let w = 0, a = 0, b = 0; const rows = st.map(s => { const d = this.done[s.id], T = s.target * k, r = d ? clamp(1 - (d.t - T) / (T * 1.5)) : 0; w += s.w; a += s.w * (d ? d.q : 0); b += s.w * r; return { id: s.id, label: s.label, skill: s.skill, crit: !!s.crit, target: T, t: d ? +d.t.toFixed(1) : null, q: d ? +d.q.toFixed(2) : 0, r: +r.toFixed(2), m: d ? d.m : [], note: d ? d.note : '' }; });
    const saf = this.lost ? 0 : clamp(1 - this.errs.reduce((x, e) => x + e.sev, 0)); return { rows, tech: Math.round(a / w * 100), resp: Math.round(b / w * 100), safe: Math.round(saf * 100), total: Math.round((a / w * .55 + b / w * .3 + saf * .15) * 100) };
  }
  async finish(ok, line) {
    if (this.over) return; this.over = true; this.closeTalk(); if (ok) Snd.siren(); this.lost = !ok; const s = this.score(), miss = s.rows.some(r => r.crit && r.t === null), bad = this.errs.some(e => e.crit), total = ok ? s.total : Math.min(s.total, 49);
    this.rec = { v: 1, when: this.when, scen: this.id, mode: this.mode, input: this.input, dur: +this.t.toFixed(1), ok, line, score: total, tech: s.tech, resp: s.resp, safe: s.safe, pass: this.cert && ok && !miss && !bad && total >= PASS, miss, bad, fps: this.input === 'VR' && pace.time > 3 ? Math.round(pace.all / pace.time) : null, steps: s.rows, errs: this.errs.map(e => ({ t: +e.t.toFixed(1), text: e.text, crit: e.crit })), extra: this.def.extra?.(this) || [] };
    Store.add(this.rec); hud.coach(); Voice.drop(); Voice.say('coach', line, { show: () => hud.caption('', shown('coach', line), 5200) }); Voice.say('coach', !ok ? 'result lost' : !this.cert ? 'result train' : this.rec.pass ? 'result pass' : 'result miss'); await new Promise(r => setTimeout(r, 7000)); if (S !== this) return; this.live = false; Snd.stopAll(); if (inVR()) menuVR('result', this.rec); else App.results(this.rec);
  }
}
const PASS = 80;

/* ---------- on-screen display (and its VR twin) ---------- */
const hud = {
  time() { const s = fmtT(S.t); if (this._t !== s) { this._t = s; $('#clock').textContent = s; } },
  toast(t, k) { const e = $('#toast'); e.textContent = t; e.className = k; e.hidden = false; clearTimeout(this.tt); this.tt = setTimeout(() => { e.hidden = true; this.fb = null; this.coach(); }, 3800); this.fb = { t, k }; this.coach(); },
  /* no progress for a while: the coach adds the reason, and only then it appears in the panel */
  explain(dt) { const m = this.main; if (!m || m.done || m.why || m.asked || Voice.busy() || S.talk) { this.idle = 0; return; } this.idle = (this.idle || 0) + dt; if (this.idle < 6.5) return; m.asked = true; Voice.say('coach', stepKey(S.id, m.id, 'why'), { step: true, if: () => this.main === m && !m.done, show: () => { m.why = shown('coach', stepKey(S.id, m.id, 'why')); this.coach(); } }); },
  caption(who, t, ms) { const e = $('#caption'); e.replaceChildren(); if (who) { const b = document.createElement('b'); b.textContent = who; e.append(b, ' '); } e.append(t); e.hidden = false; clearTimeout(this.ct); const d = ms || 2200 + t.length * 45; this.ct = setTimeout(() => e.hidden = true, d); if (inVR()) { cap3.set((x, w, h, p) => { x.fillStyle = '#13201b'; x.fillRect(0, 0, w, h); x.font = '700 32px Overpass, Arial'; let s = 32; const f = (who ? who + ': ' : '') + t; while (x.measureText(f).width > w - 50 && s > 17) x.font = `700 ${--s}px Overpass, Arial`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(f, w / 2, h / 2 + s * .35); x.textAlign = 'left'; }); cap3.until = performance.now() + d; } },
  stations() { const n = $('#stations'); if (!S) return; n.replaceChildren(...S.def.stations.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.n; b.title = `Key ${i + 1}`; b.setAttribute('aria-pressed', S.station === s); b.onclick = () => goTo(s); return b; })); },
  talk(q) {
    const e = $('#talk'); e.hidden = !q; if (!q) { talk3.hide(); return; } $('#talkwho').textContent = 'Say to ' + q.who; $('#talklist').replaceChildren(...q.opts.map((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${i + 1}. ${o.t}`; b.onclick = o.pick; b.onpointerenter = () => Voice.read(o.key); b.onpointerleave = () => Voice.hush(); return b; }));
    if (inVR()) { talk3.set((x, w, h, p) => { x.fillStyle = '#00784d'; x.fillRect(0, 0, w, 84); p.text('Say to ' + q.who, 34, 56, 38, 800, '#fff'); q.opts.forEach((o, i) => { p.say = o.key; p.button(o.t, 30, 106 + i * 144, w - 60, 128, o.pick); }); p.say = null; }); talk3.face(ahead(.95, 0, -.12)); }
  },
  setMain(s) { const all = S.steps(), t = shown('coach', stepKey(S.id, s.id, inVR() ? 'vr' : 'screen')), c = t.search(/[.!?] /) + 1; this.main = { id: s.id, n: all.indexOf(s) + 1, of: all.length, head: c > 0 ? t.slice(0, c) : t, rest: c > 0 ? t.slice(c + 1).trim() : '', why: '' }; },
  /* the panel: always the words the coach is saying, changing at the moment they are said */
  coach() {
    const e = $('#coach'); if (!S) { this.main = null; e.hidden = true; coach3.hide(); return; } $('#held').hidden = !desk.held || inVR(); if (desk.held) { $('#heldname').textContent = desk.held.name; const u = S.def.useLabel?.(S, desk.held); $('#usebtn').hidden = !u; if (u) $('#usebtn').textContent = u + ' (E)'; }
    const on = !S.cert && !S.over && S.live, s = on && !S.mem.wait && S.next(), all = S.steps();
    if (s && this.spoken !== S.when + s.id) { this.spoken = S.when + s.id; const me = S, key = stepKey(S.id, s.id, inVR() ? 'vr' : 'screen'); Voice.say('coach', key, { step: true, if: () => S === me && S.live && S.next() === s, show: () => { this.setMain(s); this.fb = null; $('#toast').hidden = true; this.coach(); } }); }
    const m = on && this.main, f = this.fb; if (!m) { e.hidden = true; coach3.hide(); return; } const cnt = s && s.id === m.id && !m.done && s.count ? `${S.mem.n} of 5` : '';
    e.hidden = false; $('#cstep').textContent = m.done ? `Step ${m.n} done` : `Step ${m.n} of ${m.of}`; $('#ctitle').textContent = m.head; $('#chow').textContent = m.rest; $('#ccount').textContent = cnt; $('#cwhy').textContent = m.why; $('#cbar').style.width = (m.n - (m.done ? 0 : 1)) / m.of * 100 + '%'; e.classList.toggle('done', !!m.done);
    if (!inVR()) return; coach3.set((x, w, hh, p) => {
      x.fillStyle = '#00784d'; x.fillRect(0, 0, w, 14); x.fillStyle = '#ff6a2b'; x.fillRect(0, 0, w * (m.n - (m.done ? 0 : 1)) / m.of, 14); const c1 = m.done ? '#7d8a84' : '#17211d'; p.text(m.done ? `Step ${m.n} done` : `Step ${m.n} of ${m.of}`, 34, 60, 26, 600, '#4b5a54'); if (cnt) { x.textAlign = 'right'; p.text(cnt, w - 34, 66, 40, 800, '#00784d', 900); x.textAlign = 'left'; }
      const size = m.rest.length + m.why.length > 190 ? 27 : m.rest.length > 110 ? 30 : 34; let y = p.text(m.head, 34, 112, 42, 800, c1); y = p.text(m.rest, 34, y + 2, size, 600, c1, undefined, 1.26); if (m.why) p.text(m.why, 34, y + 8, Math.min(size, 28), 500, '#4b5a54', undefined, 1.24);
      if (f) { x.fillStyle = f.k === 'bad' ? '#b3261e' : f.k === 'fix' ? '#8a5200' : '#00784d'; x.fillRect(0, hh - 80, w, 80); p.text(f.t, 34, hh - (x.measureText(f.t).width > w ? 46 : 30), f.t.length > 46 ? 24 : 32, 700, '#fff', w - 60, 1.12); }
    }); const c = W.pt.at(S.def.look || 'breast', V()), hd = cam.getWorldPosition(V()), d = c.clone().sub(hd); d.y = 0; const L = d.length(); d.normalize(); coach3.face(hd.clone().addScaledVector(d, clamp(L + .15, .85, 1.35)).add(V(d.z, 0, -d.x).multiplyScalar(.62)).setY(clamp(hd.y - .02, .75, 1.65)));
  },
  hover() { const e = $('#tip'), o = M.over; let t = ''; if (S && S.live && !S.over && !inVR() && !M.look && M.seen && !S.talk) { if (o?.item) t = o.item.name; else if (o?.hot) t = o.hot.name; else if (o?.body) t = o.body.person === W.hp ? W.hp.name : S.def.zone?.(o.body) || W.pt.name; } if (t) { if (e.textContent !== t) e.textContent = t; e.style.transform = `translate(${M.px + 16}px,${M.py + 18}px)`; } e.hidden = !t; el.style.cursor = t ? 'pointer' : M.look ? 'grabbing' : App.view === 'sim' ? 'grab' : 'default'; }
};

/* ---------- in-headset menu and results ---------- */
function menuVR(page, rec) {
  coach3.hide(); talk3.hide(); cap3.hide(); menu3.set((x, w, h, p) => {
    x.fillStyle = '#00784d'; x.fillRect(0, 0, w, 120);
    if (page === 'result') {
      const D = SCEN[rec.scen]; p.text(shown('coach', !rec.ok ? 'result lost' : rec.mode !== 'cert' ? 'result train' : rec.pass ? 'result pass' : 'result miss').split(/(?<=[.!]) /)[0].replace('.', ''), 40, 80, 56, 800, '#fff'); p.text(String(rec.score), 40, 300, 170, 800, '#17211d'); p.text('out of 100', 44, 345, 30, 600, '#4b5a54'); p.text(D.name + ', ' + fmtT(rec.dur), 44, 390, 26, 600, '#4b5a54', 300); if (rec.fps) p.text(rec.fps + ' frames per second', 44, 470, 24, 600, '#4b5a54', 300);
      [['Technique', rec.tech], ['Response time', rec.resp], ['Safety', rec.safe]].forEach(([n, v], i) => { const y = 170 + i * 74; p.text(n, 390, y + 24, 30, 700); x.fillStyle = '#dfe8e3'; x.fillRect(620, y, 330, 28); x.fillStyle = v >= 80 ? '#00784d' : v >= 50 ? '#c77700' : '#c22f22'; x.fillRect(620, y, 330 * v / 100, 28); p.text(v, 970, y + 25, 30, 800); });
      const weak = rec.steps.filter(s => s.t === null || s.q < .7 || s.r < .6).slice(0, 3); p.text(weak.length ? 'Practise next' : 'Every step was on time and accurate.', 390, 430, 30, 800); weak.forEach((s, i) => p.text(s.label + (s.t === null ? ': missed' : s.q < .7 ? ': technique' : ': too slow'), 390, 474 + i * 42, 27, 600)); 
      p.button('Try again', 40, h - 130, 300, 96, () => App.start(rec.scen, rec.mode), true); p.button('Choose another', 360, h - 130, 330, 96, () => menuVR('home')); p.button('Leave VR', 710, h - 130, 250, 96, () => R.xr.getSession()?.end());
    } else if (page === 'ready') {
      p.text(App.mode === 'cert' ? 'Certification' : 'Training', 40, 80, 56, 800, '#fff'); let y = p.text(shown('coach', S.cert ? 'intro cert' : 'intro ' + S.id), 40, 200, 40, 600, '#17211d', w - 80); p.text('Trigger: talk, press, choose. Grip: pick up and hold. Stick: move and turn. Upper button (B or Y): kneel.', 40, y + 40, 32, 600, '#4b5a54', w - 80); p.button('Begin', 40, h - 150, 340, 110, () => App.begin(), true); p.button('Back', 400, h - 150, 240, 110, () => menuVR('home'));
    } else {
      p.text('Before the Siren', 40, 80, 56, 800, '#fff'); p.button('Training', 40, 150, 480, 92, () => { App.mode = 'training'; p.draw(); }, App.mode !== 'cert'); p.button('Certification', 540, 150, 480, 92, () => { App.mode = 'cert'; p.draw(); }, App.mode === 'cert');
      Object.keys(SCEN).forEach((k, i) => p.button(SCEN[k].name + ', ' + SCEN[k].place.toLowerCase(), 40, 280 + i * 104, w - 80, 92, () => App.start(k, App.mode))); p.button('Random emergency', 40, 280 + 312, w - 80, 92, () => App.start('any', App.mode));
    }
  }); menu3.face(ahead(1.35, 0, -.02));
}

/* ---------- main loop ---------- */
const clock = new THREE.Clock(), pace = { n: 0, t: 0, all: 0, time: 0, gap: 3, k: 0 }; let homeT = 0;
function frame() {
  const real = Math.min(clock.getDelta(), .25), dt = Math.min(real, .05), t = clock.elapsedTime; if (!W) return;
  if (inVR()) { pace.n++; pace.t += real; if (S?.live) { pace.all++; pace.time += real; } if (pace.t > 2) { if (LITE && pace.n / pace.t < 62) pace.gap = 9; pace.n = pace.t = 0; } }
  if (LITE && ++pace.k % (inVR() ? pace.gap : 2) === 0) sun.shadow.needsUpdate = true;
  if (inVR()) vrTick(dt); else if (App.view === 'sim') deskTick(dt); else { homeT += dt; const H = SCEN[W.id].hero, a = Math.sin(homeT * .13) * .16; const p = V(...H[0]), l = V(...H[1]); p.sub(l).applyAxisAngle(V(0, 1, 0), a).add(l); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); cam.position.copy(p); cam.lookAt(l); }
  const eye = cam.getWorldPosition(V()); Snd.listen(cam); W.pt.tick(dt, eye); W.hp.tick(dt, App.view === 'sim' ? eye : W.pt.at('mouth', V())); W.g.updateMatrixWorld(true);
  SCEN[W.id].always?.(W, dt, t); if (S) S.tick(real); markTick(t); hud.hover();
  const n = new Date(); W.clock.set(n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds() + (S?.mem.jump || 0)); W.flames?.forEach((f, i) => f.scale.set(1, 1 + .14 * Math.sin(t * 11 + i) + .08 * Math.sin(t * 23), 1));
  R.render(scene, cam);
}
function fit() { if (typeof App === 'undefined' || inVR()) return; const w = el.clientWidth || 1, h = el.clientHeight || 1; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = App.view === 'sim' ? (w < h ? 78 : 62) : 38; cam.updateProjectionMatrix(); }
new ResizeObserver(() => { fit(); if (W && !inVR()) R.render(scene, cam); }).observe(el);
