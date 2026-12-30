'use strict';
/* Sound: recorded voices and recorded effects, placed in the room around the listener.
   Effects are CC0 recordings from the SFXMint library, streamed from sfxmint.com. */
const FX = {
  breath: 'growth-9b53f5481cd04fc4967e5323-part-1-v2', wheeze: 'breathing-02', cough: 'cough-06', cough1: 'cough-01', gasp: 'post-scream-gasp-01', choke: 'growth-8e22f4565cc4cd84f44eef9d-retry', thump: 'flesh-hit-03', push: 'impact-punch-77', cloth: 'growth-2984449924d4e9e7ac74529f-part-1-v1',
  velcro: 'velcro-06', button: 'ui-click-87', ratchet: 'stopwatch-button-08', pen: 'office-pen-17', siren: 'mechanical-siren-12', cafe: 'crowd-murmur-81', school: 'market-ambience-02', saw: 'circular-saw-07'
};
const Snd = {
  ctx: null, on: true, buf: {}, loops: {},
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; } try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx, cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 3; cp.attack.value = .004; cp.release.value = .16; this.out = c.createGain(); this.out.gain.value = this.on ? 1 : 0; this.out.connect(cp).connect(c.destination);
    /* a short, quiet room echo so recordings sit in the space */
    const n = c.sampleRate * .42 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let p = 0; for (let i = 0; i < n; i++) { p += ((Math.random() * 2 - 1) - p) * .42; d[i] = p * Math.pow(1 - i / n, 3.2) * (i < 90 ? i / 90 : 1); } } this.room = c.createConvolver(); this.room.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.room.connect(rg).connect(this.out);
    this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.load(); Voice.load();
  },
  async load() { await Promise.all(Object.entries(FX).map(async ([k, s]) => { try { const r = await fetch(`https://sfxmint.com/dl/${s}.mp3?src=mcp`); if (!r.ok) throw 0; this.buf[k] = await this.ctx.decodeAudioData(await r.arrayBuffer()); if (this.want?.[k]) { const a = this.want[k]; delete this.want[k]; this.loop(...a); } } catch { this.missing = (this.missing || []).concat(k); } })); },
  mute(m) { this.on = !m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .03); if (m) Voice.stop(); },
  listen(cam) { const c = this.ctx; if (!c) return; const l = c.listener, p = cam.getWorldPosition(V()), f = cam.getWorldDirection(V()), u = V(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())); if (l.positionX) { const t = c.currentTime + .03; for (const [k, v] of [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', f.x], ['forwardY', f.y], ['forwardZ', f.z], ['upX', u.x], ['upY', u.y], ['upZ', u.z]]) l[k].linearRampToValueAtTime(v, t); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } },
  place(at, wet = .2) { /* returns the node to play into: a spot in the room, or straight to the ears */
    const c = this.ctx; if (!at) return this.out; const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.1; p.rolloffFactor = .8; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); p.connect(this.out); const w = c.createGain(); w.gain.value = wet; p.connect(w).connect(this.room); return p;
  },
  fx(n, { at = null, vol = 1, rate = 1, from = 0, dur, hp, lp, fade = .02 } = {}) {
    const c = this.ctx, b = this.buf[n]; if (!c || !b) return false; const t = c.currentTime, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; let o = s; for (const [f, y] of [[hp, 'highpass'], [lp, 'lowpass']]) if (f) { const q = c.createBiquadFilter(); q.type = y; q.frequency.value = f; o.connect(q); o = q; }
    const len = (dur ?? b.duration - from) / rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(fade, len / 3)); g.gain.setValueAtTime(vol, t + len * .75); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(this.place(at)); s.start(t, from, dur); return true;
  },
  tone(freq, dur, vol, type = 'sine', to = freq, delay = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + .05); },
  noise(dur, freq, q, vol, type = 'bandpass', to = freq, att = .02) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur + .05); },
  /* soft wooden notes, like a small marimba */
  note(f, v, d = 0) { this.tone(f, .5, v, 'sine', f, d); this.tone(f * 3.93, .09, v * .3, 'sine', f * 3.93, d); },
  good() { this.note(523, .07); this.note(784, .07, .09); }, bad() { this.note(233, .1); this.note(196, .1, .12); },
  spot: n => W?.pt?.cur ? W.pt.at(n, V()) : null,
  click(at) { this.fx('button', { at, vol: .9 }); }, tick(at) { this.fx('ratchet', { at, vol: .55, from: .01, dur: .13, rate: rnd(.92, 1.08) }); }, cloth(at) { this.fx('cloth', { at, vol: 3.2, rate: rnd(.85, 1.1) }); }, velcro(at) { this.fx('velcro', { at, vol: .8, from: .1 }); }, pen(at) { this.fx('pen', { at, vol: 4.5, from: .15, dur: .8 }); },
  thump(p = 1, push) { this.fx(push ? 'push' : 'thump', { at: this.spot(push ? 'belly' : 'back'), vol: .45 + .4 * p, rate: rnd(.86, 1) }); this.cloth(this.spot('back')); },
  cough() { this.fx('cough', { at: this.spot('mouth'), vol: .95, rate: this.pitch() }); }, gasp() { this.fx('gasp', { at: this.spot('mouth'), vol: .8, rate: this.pitch() }); }, choke() { this.fx('choke', { at: this.spot('mouth'), vol: 3.4, rate: this.pitch() * rnd(.8, .95) }); }, pitch: () => W?.pt?.P.id === 'maya' ? 1.12 : .93,
  /* one full breath in and out; wheeze 0..1 adds a tight whistle */
  breath(wheeze, at, sec = 2.4) { const p = this.pitch(); if (wheeze > .25) { const a = this.bn = !this.bn; this.fx('wheeze', { at, vol: .3 + wheeze * .55, from: a ? .02 : 4.5, dur: a ? 1.75 : 2.3, rate: clamp((a ? 1.75 : 2.3) / sec, .95, 1.55) * p, hp: 420, fade: .12 }); } else this.fx('breath', { at, vol: 2.1, dur: 1.4, rate: .85 * p, fade: .08 }); },
  siren() { this.fx('siren', { at: V(-7, 2, -9), vol: 1.5, rate: .96, lp: 1500, fade: 1.2 }); },
  loop(name, vol = .3, at = null, a = 0, b, rate = 1, lp) {
    const c = this.ctx; if (!c || this.loops[name]) return; const u = this.buf[name]; if (!u) { (this.want ||= {})[name] = [name, vol, at, a, b, rate, lp]; return; }
    /* two overlapping players hide the seam */
    const end = b ?? u.duration, len = (end - a) / rate, x = Math.min(1, len * .25), g = c.createGain(); let o = g; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f); o = f; } o.connect(this.place(at, .12)); g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, c.currentTime + .7); const L = this.loops[name] = { g, n: new Set(), on: true }; let t = c.currentTime + .02;
    const next = () => { if (!L.on) return; const s = c.createBufferSource(), e = c.createGain(); s.buffer = u; s.playbackRate.value = rate; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + x); e.gain.setValueAtTime(1, t + len - x); e.gain.linearRampToValueAtTime(0, t + len); s.connect(e).connect(g); s.start(t, a, end - a); L.n.add(s); s.onended = () => L.n.delete(s); t += len - x; L.h = setTimeout(next, Math.max(60, (t - c.currentTime - .6) * 1000)); }; next();
  },
  stop(name, t = .4) { if (this.want) delete this.want[name]; const l = this.loops[name]; if (!l) return; delete this.loops[name]; l.on = false; clearTimeout(l.h); const c = this.ctx; l.g.gain.cancelScheduledValues(c.currentTime); l.g.gain.setTargetAtTime(0, c.currentTime, t / 3); if (name === 'saw') l.n.forEach(s => s.playbackRate.setTargetAtTime(.25, c.currentTime, t / 2)); l.n.forEach(s => s.stop(c.currentTime + t * 2.4)); },
  stopAll() { Object.keys(this.loops).forEach(k => this.stop(k)); this.want = {}; Voice.stop(); }
};

/* ---------- voices ---------- */
const Voice = {
  on: true, raw: {}, dec: {}, q: [], now: null, len: {},
  async load() { /* recordings, a few at a time, people in the room first */
    if (this.started) return; this.started = true; try { this.len = await (await fetch(Assets.u('audio/voice/index.json'))).json(); } catch { return; } const ids = Object.keys(this.len); let i = 0; const one = async () => { while (i < ids.length) { const id = ids[i++]; try { this.raw[id] ||= await (await fetch(Assets.u(`audio/voice/${id}.mp3`))).arrayBuffer(); } catch { /* stays text only */ } } }; await Promise.all([1, 2, 3, 4, 5].map(one));
  },
  async get(id) { if (this.dec[id]) return this.dec[id]; if (!(id in this.len) || !Snd.ctx) return null; try { const a = this.raw[id] || await (await fetch(Assets.u(`audio/voice/${id}.mp3`))).arrayBuffer(); return this.dec[id] = await Snd.ctx.decodeAudioData(a.slice(0)); } catch { return null; } },
  /* o: person who speaks, urgent (cut in), if (still wanted?), show (called as it starts), phone */
  say(who, text, o = {}) {
    const it = { id: vid(who, text), who, text, ...o }; if (o.urgent) { this.q = this.q.filter(x => x.who !== 'coach'); this.cut(); this.q.unshift(it); } else if (who !== 'coach') { /* people answer before the coach goes on */ let i = this.q.findIndex(x => x.who === 'coach'); if (i < 0 || o.later) i = this.q.length; this.q.splice(i, 0, it); } else { if (o.step) this.q = this.q.filter(x => !x.step); this.q.push(it); if (this.q.length > 6) this.q.splice(this.q.findIndex(x => x.who === 'coach'), 1); } this.next();
  },
  /* the step is done: what the coach was still saying about it is old news */
  drop() { this.q = this.q.filter(x => !x.step); if (this.now?.step) { this.cut(); setTimeout(() => this.next(), 60); } },
  busy() { return !!this.now || this.q.length > 0; },
  async next() {
    if (this.now || !this.q.length) return; const it = this.now = this.q.shift(); if (it.if && !it.if()) { this.now = null; return this.next(); } const b = this.on && Snd.on ? await this.get(it.id) : null; if (this.now !== it) return; it.show && it.show(b ? b.duration : null);
    const done = () => { if (this.now !== it) return; this.now = null; if (it.person) it.person.talking = false; setTimeout(() => this.next(), it.who === 'coach' ? 120 : 220); };
    if (!b) { if (it.person) it.person.talking = false; it.h = setTimeout(done, it.show ? Math.min(2600, 500 + it.text.length * 32) : 50); return; }
    const c = Snd.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = it.who === 'coach' ? 1 : it.phone ? .95 : .8; let o = s; if (it.phone) { for (const [t, f] of [['highpass', 420], ['lowpass', 2900]]) { const q = c.createBiquadFilter(); q.type = t; q.frequency.value = f; q.Q.value = .9; o.connect(q); o = q; } }
    if (it.person) { this.an ||= Object.assign(c.createAnalyser(), { fftSize: 512, smoothingTimeConstant: .35 }); this.fd ||= new Uint8Array(256); o.connect(this.an); it.person.talking = true; const p = it.pan = Snd.place(it.person.at('mouth', V()), .22); o.connect(g).connect(p); } else o.connect(g).connect(it.phone && it.at ? Snd.place(it.at, .15) : Snd.out);
    it.s = s; it.g = g; s.onended = done; s.start();
  },
  cut() { const n = this.now; if (!n) return; this.now = null; clearTimeout(n.h); if (n.person) n.person.talking = false; if (n.s) { n.g.gain.setTargetAtTime(0, Snd.ctx.currentTime, .03); n.s.onended = null; n.s.stop(Snd.ctx.currentTime + .15); } },
  stop() { this.q = []; this.cut(); this.hush(); },
  /* answers read aloud while you point at them */
  async read(text) { if (this.rt === text) return; this.hush(); this.rt = text; if (!this.on || !Snd.on) return; const b = await this.get(vid('you', text)); if (!b || this.rt !== text) return; if (this.now?.who === 'coach') this.cut(); const c = Snd.ctx, s = this.rs = c.createBufferSource(), g = this.rg = c.createGain(); s.buffer = b; g.gain.value = .9; s.connect(g).connect(Snd.out); s.start(c.currentTime + .08); },
  hush() { this.rt = null; if (this.rs) { this.rg.gain.setTargetAtTime(0, Snd.ctx.currentTime, .02); this.rs.stop(Snd.ctx.currentTime + .1); this.rs = null; } },
  /* mouth shapes from the sound itself */
  shape(p, dt) {
    const a = this.an, d = this.fd, m = p.mouth; if (!a) return; a.getByteFrequencyData(d); const hz = Snd.ctx.sampleRate / 512, band = (lo, hi) => { let s = 0, n = 0; for (let i = Math.max(1, lo / hz | 0); i <= hi / hz && i < 256; i++) { s += d[i]; n++; } return s / n / 255; }, l = band(120, 480), b = band(520, 1250), e = band(1500, 2900), h = band(4200, 8500), v = clamp((l * .8 + b * 1.1 + e * .5) * 1.35 - .32), tot = l + b + e + .02, k = (n, x, r = 20) => m[n] += (clamp(x) - m[n]) * Math.min(1, dt * r);
    k('SS', (h * 2.1 - l * .7 - .12) * 1.5); k('aa', v * clamp(b / tot * 2.7 - .15) * 1.05); k('E', v * clamp(e / tot * 3.1 - .35) * .9); k('O', v * clamp(l / tot * 2.1 - .62) * .95); k('U', v * clamp(l / tot * 2.6 - 1.25) * .8); k('PP', v < .05 && l < .22 ? .55 : 0, 26);
    if (this.now?.pan && p.cur) { const q = p.at('mouth', V()), n = this.now.pan; if (n.positionX) { n.positionX.value = q.x; n.positionY.value = q.y; n.positionZ.value = q.z; } }
  }
};
