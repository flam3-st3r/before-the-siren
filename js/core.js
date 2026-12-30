'use strict';
/* Shared helpers: maths, noise, painted surfaces, and the sculpting system
   (smooth shapes are described as distance fields and turned into fine meshes). */
const LITE = /OculusBrowser|Quest|Pico|Mobile VR/i.test(navigator.userAgent) || /[?&]quest\b/.test(location.search);
const $ = s => document.querySelector(s);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let _seed = 7;
const rnd = (a = 1, b) => { _seed = (_seed * 16807) % 2147483647; const r = _seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

/* ---------- noise ---------- */
const PERM = new Uint8Array(512), GRAD = new Float32Array(256);
for (let i = 0; i < 256; i++) { PERM[i] = i; GRAD[i] = rnd(-1, 1); }
for (let i = 255; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [PERM[i], PERM[j]] = [PERM[j], PERM[i]]; }
for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
  const h = (i, j, k) => GRAD[PERM[PERM[PERM[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]];
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v),
    lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
/* repeating 2D noise, so painted surfaces tile without seams */
function pnoise(u, v, p, s = 0) {
  const x = u * p, y = v * p, X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y;
  const f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), m = n => ((n % p) + p) % p;
  const h = (i, j) => GRAD[PERM[PERM[(m(X + i) + s) & 255] + (m(Y + j) & 255)]];
  return lerp(lerp(h(0, 0), h(1, 0), f), lerp(h(0, 1), h(1, 1), f), g);
}
const pfbm = (u, v, p, oct = 4, s = 0) => { let a = 0, w = .5; for (let i = 0; i < oct; i++) { a += w * pnoise(u, v, p << i, s + i * 17); w *= .5; } return a; };

/* ---------- painted surfaces ---------- */
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }
const _tx = new Map();
function tex(c, srgb = true, rep = [1, 1]) { /* copies share one picture on the graphics chip */
  const old = _tx.get(c), t = old ? old.clone() : new THREE.CanvasTexture(c); if (old) t.needsUpdate = true; else _tx.set(c, t); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = LITE ? 4 : 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* paint(u,v) returns [r,g,b,height 0..1,roughness 0..1] */
const _surf = {};
function surface(name, size, paint, str = 2) {
  if (_surf[name]) return _surf[name]; if (LITE) { size = Math.min(size, 512); str *= .6; }
  const [c, x] = canvas(size), [n, nx] = canvas(size), [r, rx] = canvas(size);
  const C = x.createImageData(size, size), N = nx.createImageData(size, size), R = rx.createImageData(size, size), H = new Float32Array(size * size);
  for (let j = 0, i = 0; j < size; j++) for (let k = 0; k < size; k++, i++) {
    const o = paint(k / size, j / size), q = i * 4;
    C.data[q] = o[0]; C.data[q + 1] = o[1]; C.data[q + 2] = o[2]; C.data[q + 3] = 255; H[i] = o[3];
    R.data[q] = R.data[q + 1] = R.data[q + 2] = clamp(o[4]) * 255; R.data[q + 3] = 255;
  }
  for (let j = 0; j < size; j++) for (let k = 0; k < size; k++) {
    const l = H[j * size + (k + size - 1) % size], e = H[j * size + (k + 1) % size], a = H[((j + size - 1) % size) * size + k], b = H[((j + 1) % size) * size + k];
    let dx = (l - e) * str * 4, dy = (b - a) * str * 4; const m = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = (j * size + k) * 4;
    N.data[q] = (dx * m * .5 + .5) * 255; N.data[q + 1] = (dy * m * .5 + .5) * 255; N.data[q + 2] = (m * .5 + .5) * 255; N.data[q + 3] = 255;
  }
  x.putImageData(C, 0, 0); nx.putImageData(N, 0, 0); rx.putImageData(R, 0, 0);
  return _surf[name] = { c, n, r };
}
function surfMat(s, rep, extra = {}) {
  return new THREE.MeshStandardMaterial({ map: tex(s.c, true, rep), normalMap: tex(s.n, false, rep), roughnessMap: tex(s.r, false, rep), roughness: 1, ...extra });
}
const SURF = {
  vinyl: () => surface('vinyl', 1024, (u, v) => {
    const X = u * 4, Y = v * 4, fx = X % 1, fy = Y % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy), t = PERM[(Math.floor(X) * 7 + Math.floor(Y) * 31) & 255] / 255;
    const odd = (Math.floor(X) + Math.floor(Y)) & 1, s = pnoise(u, v, 160), f = pfbm(u, v, 6), g = sstep(.002, .01, e);
    const b = (odd ? 196 : 214) + t * 8 + f * 12 + (-22 * sstep(.35, .8, s) + 9 * sstep(-.35, -.8, s));
    return [b * lerp(.55, 1, g), b * lerp(.55, .985, g), b * lerp(.55, .94, g), g * .5 + f * .03, .34 + f * .25 + (1 - g) * .4];
  }, 1.2),
  planks: () => surface('planks', 1024, (u, v) => {
    const row = Math.floor(v * 8), off = (PERM[row * 13] / 255), X = u * 2 + off, id = PERM[(row * 17 + Math.floor(X) * 41) & 255] / 255, fy = (v * 8) % 1, fx = X % 1;
    const e = Math.min(sstep(0, .035, Math.min(fy, 1 - fy)), sstep(0, .006, Math.min(fx, 1 - fx)));
    const g = pfbm(u + id, v * 1, 8, 5, row * 3) * .6 + pnoise(u, v, 256, row) * .15, r = Math.sin((v * 60 + pfbm(u, v, 4, 4, row) * 9 + id * 20) * 3.1) * .5 + .5;
    const k = .66 + id * .26 + g * .22 + r * .045;
    return [150 * k * lerp(.3, 1, e), 97 * k * lerp(.3, 1, e), 58 * k * lerp(.3, 1, e), e * .5 + r * .02 + g * .05, .44 + r * .06 + (1 - e) * .4];
  }, 1.6),
  wood: () => surface('wood', 1024, (u, v) => {
    const w = pfbm(u, v, 3, 5) * 1.6, r = Math.sin((v * 26 + w * 5 + pnoise(u, v, 8) * .6) * 2.2) * .5 + .5, f = pnoise(u * 1, v, 256) * .5 + pfbm(u, v, 32, 3) * .5;
    const k = .88 + r * .08 + f * .14; return [198 * k, 156 * k, 110 * k, r * .04 + f * .1, .42 + r * .08];
  }, .8),
  brick: () => surface('brick', 1024, (u, v) => {
    const row = Math.floor(v * 12), X = u * 5 + (row & 1) * .5, id = PERM[(row * 29 + (Math.floor(X) % 5) * 53) & 255] / 255, fx = X % 1, fy = (v * 12) % 1, n = pfbm(u, v, 24, 4);
    const e = sstep(.03, .1, Math.min(fy, 1 - fy) + n * .05) * sstep(.012, .04, Math.min(fx, 1 - fx) + n * .02), k = .62 + id * .42 + n * .5;
    return [lerp(150, 158 * k, e), lerp(142, 78 * k, e), lerp(132, 60 * k, e), e * .7 + n * .22, .9 - e * .1];
  }, 3),
  concrete: () => surface('concrete', 1024, (u, v) => {
    const a = pfbm(u, v, 4, 5), b = pfbm(u, v, 40, 3, 9), p = sstep(.55, .95, pnoise(u, v, 200, 5)), l = Math.min((u * 2) % 1, 1 - (u * 2) % 1, (v * 2) % 1, 1 - (v * 2) % 1), g = sstep(.001, .005, l);
    const k = (142 + a * 52 + b * 22 - p * 7) * lerp(.5, 1, g); return [k, k * .985, k * .955, .5 + b * .09 - (1 - g) * .5, .62 + a * .5 + b * .1];
  }, 1.6),
  plaster: () => surface('plaster', 512, (u, v) => { const n = pfbm(u, v, 24, 4), k = 246 + n * 10; return [k, k, k, n * .4 + .5, .86]; }, .22),
  weave: () => surface('weave', 256, (u, v) => { const a = Math.sin(u * 201.06) * .5 + .5, b = Math.sin(v * 201.06) * .5 + .5, c = ((Math.floor(u * 64) + Math.floor(v * 64)) & 1) ? a : b, k = 214 + c * 36 + pnoise(u, v, 32) * 8; return [k, k, k, c, .95]; }, 1.4),
  brushed: () => surface('brushed', 512, (u, v) => { const n = pnoise(u * .5, v, 256) * .5 + pfbm(u, v, 5, 3) * .7, k = 226 + n * 16; return [k, k, k, .5 + n * .05, .36 + n * .16]; }, .5),
  foil: () => surface('foil', 512, (u, v) => { const n = Math.abs(pfbm(u, v, 7, 5)), m = Math.abs(pfbm(u, v, 13, 4, 40)), k = 240; return [k, k, k, n * 1.3 + m, .2 + n * .3]; }, 1.5)
};
const _pm = {}, paintMat = (color, rough = .5, extra) => extra ? new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }) : _pm[color + rough] ||= new THREE.MeshStandardMaterial({ color, roughness: rough });
const metalMat = (color = '#c9ccd0', rough = .32) => _pm['m' + color + rough] ||= surfMat(SURF.brushed(), [1, 1], { color, metalness: .92, roughness: rough * 2.4 });

/* ---------- small geometry helpers ---------- */
const rbox = (w, h, d, r = .008, s = LITE ? (Math.max(w, h, d) < .09 ? 1 : 2) : 4) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const lathe = (pts, seg = 56) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), LITE ? Math.round(seg * .6) : seg);
const cyl = (r, h, r2 = r, seg = 40) => new THREE.CylinderGeometry(r2, r, h, seg);
const caps = (r, l, seg = 20) => new THREE.CapsuleGeometry(r, l, 10, seg);
function tube(pts, r, seg = 60, rs = 14) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), LITE ? 22 : seg, r, LITE ? 9 : rs); }
function mk(geo, mat, x = 0, y = 0, z = 0, parent = null, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast !== false; if (LITE && m.castShadow) { geo.boundingSphere || geo.computeBoundingSphere(); if (geo.boundingSphere.radius < .06) m.castShadow = false; } m.receiveShadow = o.recv !== false;
  if (o.rx || o.ry || o.rz) m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); if (parent) parent.add(m); return m;
}
function label(w, h, draw, extra = {}) { const [c, x] = canvas(w, h); draw(x, w, h); return new THREE.MeshStandardMaterial({ map: tex(c), roughness: .55, ...extra }); }

/* join everything in a room that never moves, one piece per material: far fewer draw calls */
function mergeStatic(g, keep) {
  g.updateMatrixWorld(true); const sets = new Map(), skip = new Set(keep.filter(Boolean)), walk = o => { if (skip.has(o)) return; if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) { const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join(); (sets.get(k) || sets.set(k, []).get(k)).push(o); } o.children.forEach(walk); }; walk(g);
  for (const L of sets.values()) {
    if (L.length < 2 || L.some(o => o.children.length)) continue; let nv = 0, ni = 0; for (const o of L) { const q = o.geometry; nv += q.attributes.position.count; ni += q.index ? q.index.count : q.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), I = new Uint32Array(ni), v = V(), nm = new THREE.Matrix3(); let a = 0, b = 0;
    for (const o of L) { const q = o.geometry, p = q.attributes.position, n = q.attributes.normal, t = q.attributes.uv; nm.getNormalMatrix(o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3); if (t) { T[(a + i) * 2] = t.getX(i); T[(a + i) * 2 + 1] = t.getY(i); } } const c = q.index ? q.index.count : p.count; for (let i = 0; i < c; i++) I[b + i] = a + (q.index ? q.index.getX(i) : i); a += p.count; b += c; o.removeFromParent(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(T, 2)); G.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(G, L[0].material); m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.renderOrder = L[0].renderOrder; g.add(m);
  }
}

/* ---------- sculpting: distance-field shapes ---------- */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const SD = {
  sph: (c, r) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return Math.sqrt(x * x + y * y + z * z) - r; },
  ell: (c, r) => (x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2]; const a = x / r[0], b = y / r[1], d = z / r[2], k0 = Math.sqrt(a * a + b * b + d * d);
    if (k0 < 1e-5) return -Math.min(r[0], r[1], r[2]);
    const e = a / r[0], f = b / r[1], g = d / r[2]; return k0 * (k0 - 1) / Math.sqrt(e * e + f * f + g * g);
  },
  cap: (a, b, r1, r2 = r1) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], q = 1 / (bx * bx + by * by + bz * bz);
    return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = clamp((x * bx + y * by + z * bz) * q); x -= bx * t; y -= by * t; z -= bz * t; return Math.sqrt(x * x + y * y + z * z) - r1 - (r2 - r1) * t; };
  },
  box: (c, h, r) => (x, y, z) => {
    x = Math.abs(x - c[0]) - h[0] + r; y = Math.abs(y - c[1]) - h[1] + r; z = Math.abs(z - c[2]) - h[2] + r;
    const a = Math.max(x, 0), b = Math.max(y, 0), d = Math.max(z, 0); return Math.sqrt(a * a + b * b + d * d) + Math.min(Math.max(x, y, z), 0) - r;
  },
  at: (M, f) => { const e = M.clone().invert().elements; return (x, y, z) => f(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
};
/* list entries: u = join, s = carve, i = keep only inside, a = add a small offset */
const U = (f, k = .02) => ({ op: 'u', f, k }), CUT = (f, k = .01) => ({ op: 's', f, k }), KEEP = (f, k = .01) => ({ op: 'i', f, k }), ADD = f => ({ op: 'a', f });
function evalSDF(L, x, y, z) {
  let d = 9;
  for (let i = 0; i < L.length; i++) {
    const p = L[i], e = p.f(x, y, z);
    if (p.op === 'u') d = smin(d, e, p.k); else if (p.op === 's') d = smax(d, -e, p.k); else if (p.op === 'i') d = smax(d, e, p.k); else d += e;
  }
  return d;
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function sculpt(list, lo, hi, h, aoF) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 2, ny = Math.ceil((hi[1] - lo[1]) / h) + 2, nz = Math.ceil((hi[2] - lo[2]) / h) + 2;
  const sy = nx, sz = nx * ny, G = new Float32Array(nx * ny * nz).fill(1), B = 8, R = h * B * .87;
  const bx = Math.ceil(nx / B), by = Math.ceil(ny / B), bz = Math.ceil(nz / B), lists = new Array(bx * by * bz);
  for (let c = 0; c < bz; c++) for (let b = 0; b < by; b++) for (let a = 0; a < bx; a++) {
    const X = lo[0] + (a * B + 3.5) * h, Y = lo[1] + (b * B + 3.5) * h, Z = lo[2] + (c * B + 3.5) * h;
    const L = list.filter(p => p.op === 'a' || p.op === 'i' || p.f(X, Y, Z) * .7 < R + p.k + 3 * h);
    if (!L.some(p => p.op === 'u')) continue;
    lists[a + b * bx + c * bx * by] = L;
    const d = evalSDF(L, X, Y, Z), far = Math.abs(d) * .55 > R + 2 * h;
    for (let k = c * B; k < Math.min(nz, c * B + B); k++) for (let j = b * B; j < Math.min(ny, b * B + B); j++) for (let i = a * B; i < Math.min(nx, a * B + B); i++)
      G[i + j * sy + k * sz] = far ? d : evalSDF(L, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const id = new Int32Array(G.length).fill(-1), P = [], own = [], I = [], O = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = i + j * sy + k * sz; let m = 0;
    for (let q = 0; q < 8; q++) if ((g[q] = G[c + O[q]]) < 0) m++;
    if (m === 0 || m === 8) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of EDGES) if ((g[a] < 0) !== (g[b] < 0)) {
      const t = g[a] / (g[a] - g[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); n++;
    }
    id[c] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
    own.push(lists[(i >> 3) + (j >> 3) * bx + (k >> 3) * bx * by] || list);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = i + j * sy + k * sz, s = G[c] < 0;
    if (s !== (G[c + 1] < 0)) quad(id[c - sy - sz], id[c - sz], id[c], id[c - sy], s);
    if (s !== (G[c + sy] < 0)) quad(id[c - sz - 1], id[c - 1], id[c], id[c - sz], s);
    if (s !== (G[c + sz] < 0)) quad(id[c - 1 - sy], id[c - sy], id[c], id[c - 1], s);
  }
  const n = P.length / 3, N = new Float32Array(n * 3), C = new Float32Array(n * 3).fill(1), e = h * .5;
  for (let i = 0; i < n; i++) {
    const L = own[i]; let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a, b, c, l;
    for (let r = 0; r < 2; r++) {
      const d = evalSDF(L, x, y, z);
      a = evalSDF(L, x + e, y, z) - evalSDF(L, x - e, y, z); b = evalSDF(L, x, y + e, z) - evalSDF(L, x, y - e, z); c = evalSDF(L, x, y, z + e) - evalSDF(L, x, y, z - e);
      l = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); a *= l; b *= l; c *= l;
      if (r === 0) { const q = clamp(d, -h * .6, h * .6); x -= a * q; y -= b * q; z -= c * q; }
    }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N[i * 3] = a; N[i * 3 + 1] = b; N[i * 3 + 2] = c;
    if (aoF) { let o = 0; for (const [t, w] of [[.012, .3], [.03, .35], [.07, .35]]) o += Math.max(0, t - aoF(x + a * t, y + b * t, z + c * t)) / t * w; C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = clamp(1 - o * .85, .22, 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setIndex(I); return geo;
}

/* ---------- sound: everything is synthesised, no files ---------- */
const Snd = {
  ctx: null, on: true, voice: true, loops: {},
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(c.destination);
    this.nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  },
  mute(m) { this.on = !m; if (this.out) this.out.gain.value = m ? 0 : .8; if (m && window.speechSynthesis) speechSynthesis.cancel(); },
  noise(dur, freq, q, vol, type = 'bandpass', to = freq, att = .005) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + dur + .05);
  },
  tone(freq, dur, vol, type = 'sine', to = freq, delay = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + .05);
  },
  good() { this.tone(660, .16, .12); this.tone(990, .3, .1, 'sine', 990, .09); },
  bad() { this.tone(196, .32, .16, 'triangle', 150); },
  click() { this.noise(.05, 3200, 2, .5); this.tone(1400, .04, .12, 'square', 700); },
  thump(p = 1) { this.tone(120, .16, .5 * p, 'sine', 48); this.noise(.09, 500, .7, .35 * p, 'lowpass'); },
  cloth() { this.noise(.28, 1500, .6, .12, 'bandpass', 700, .05); },
  velcro() { this.noise(.4, 3600, .8, .22, 'bandpass', 5200, .03); },
  tick() { this.noise(.03, 2400, 4, .2); },
  cough() { for (let i = 0; i < 2; i++) setTimeout(() => { this.noise(.2, 900, 1.2, .5, 'bandpass', 380); this.tone(190, .15, .14, 'sawtooth', 110); }, i * 330); },
  gasp() { this.noise(.9, 700, 1.4, .34, 'bandpass', 2300, .35); },
  choke() { this.noise(.22, 420, 5, .22, 'bandpass', 260); },
  breath(wheeze, inhale) { this.noise(inhale ? .8 : 1.1, inhale ? 1100 : 750, 1.1, .035 + wheeze * .03, 'bandpass', inhale ? 1500 : 480, .3); if (wheeze > .15) { this.tone(inhale ? 520 : 430, .9, .022 * wheeze, 'sawtooth', inhale ? 610 : 370); this.tone(inhale ? 705 : 590, .8, .016 * wheeze, 'sawtooth', inhale ? 760 : 520, .08); } },
  beat() { this.tone(62, .12, .16, 'sine', 42); this.tone(54, .12, .1, 'sine', 38, .16); },
  siren() { for (let i = 0; i < 6; i++) this.tone(i % 2 ? 960 : 640, .62, .02 + i * .006, 'triangle', i % 2 ? 640 : 960, i * .6); },
  loop(name, freq, q, vol, tone) {
    if (!this.ctx || this.loops[name]) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, c.currentTime + .6);
    s.connect(f).connect(g).connect(this.out); s.start(); const n = [s];
    if (tone) { const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.value = tone; og.gain.value = .16; o.connect(og).connect(g); o.start(); n.push(o); }
    this.loops[name] = { g, n };
  },
  stop(name, t = .5) { const l = this.loops[name]; if (!l) return; delete this.loops[name]; const c = this.ctx; l.g.gain.cancelScheduledValues(c.currentTime); l.g.gain.setTargetAtTime(0, c.currentTime, t / 3); l.n.forEach(n => n.stop(c.currentTime + t * 2)); },
  stopAll() { Object.keys(this.loops).forEach(k => this.stop(k)); if (window.speechSynthesis) speechSynthesis.cancel(); },
  speak(text, pitch = 1, rate = 1.05) {
    if (!this.on || !this.voice || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.pitch = pitch; u.rate = rate; u.volume = .9; speechSynthesis.speak(u); } catch { /* no voice on this device */ }
  }
};
