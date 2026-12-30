'use strict';
/* Start screen, moving between views, entering VR. */
const App = {
  view: 'home', mode: 'training', scen: 'ana', any: false,
  show(v) { this.view = v; document.body.className = v; hud.hover(); fit(); if (v !== 'sim') { $('#coach').hidden = true; desk.obj.visible = arm.visible = false; } },
  bar(p) { $('#loadbar').style.width = clamp(p) * 100 + '%'; },
  async world(id, name) { if (!worlds[id]) { $('#load').hidden = false; $('#loadname').textContent = name || SCEN[id].place; this.bar(.02); if (inVR()) await fadeTo(1, 250); } const w = await loadWorld(id, p => this.bar(p)); $('#load').hidden = true; showWorld(w); return w; },
  async pick(id) { this.any = id === 'any'; if (!this.any) this.scen = id; this.paint(); if (this.any) return; await this.world(id); if (this.view === 'home') resetWorld(W); fit(); },
  paint() {
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === this.mode)); const c = $('#cases');
    if (!c.children.length) c.append(...Object.entries(SCEN).map(([k, d]) => h('button', { type: 'button', role: 'radio', 'data-case': k, onclick: () => this.pick(k) }, h('b', {}, d.name), h('span', {}, d.blurb))), h('button', { type: 'button', role: 'radio', 'data-case': 'any', onclick: () => this.pick('any') }, h('b', {}, 'Random emergency'), h('span', {}, 'Find out what it is when you get there.')));
    c.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.dataset.case === (this.any ? 'any' : this.scen)));
  },
  async start(id, mode) {
    const blind = id === 'any'; if (blind) { const k = Object.keys(SCEN); id = k[Math.floor(Math.random() * k.length)]; } this.scen = id; this.mode = mode; Snd.start(); Snd.stopAll(); if (S) { S.over = true; S = null; } hands().forEach(drop);
    await this.world(id, blind ? 'On the way to an emergency' : null); this.show('sim'); resetWorld(W); S = new Session(id, mode, blind); goTo(S.def.stations[0], true); hud.stations(); hud.talk(null); $('#toast').hidden = $('#caption').hidden = $('#jump').hidden = true; hud.fb = null; hud._t = null; hud.time(); hud.coach(); if (inVR()) await fadeTo(0, 400);
    $('#runname').textContent = `${MODE[mode]}${blind ? '' : ', ' + S.def.name.toLowerCase()}`; $('#rtitle').textContent = mode === 'cert' ? 'Someone needs help' : S.def.name; $('#rtext').textContent = mode === 'cert' ? 'You get no hints and no second try. The patient gets worse until you act. The clock starts when you press Begin.' : S.def.intro;
    const touch = matchMedia('(pointer:coarse)').matches; $('#rkeys').replaceChildren(...[[touch ? 'Tap' : 'Click', 'talk, touch or pick up what is under the pointer'], ['Press and hold', 'push, inject, strike or turn'], ['Drag on empty space', 'look around'], [touch ? 'Buttons at the bottom' : 'Keys 1 to 4', 'change where you stand'], ...(touch ? [] : [['E and Q', 'use or put down what you hold']])].map(([a, b]) => h('li', {}, h('b', {}, a), ': ' + b)));
    Voice.say('coach', mode === 'cert' ? 'intro cert' : 'intro ' + id); $('#ready').hidden = inVR(); if (inVR()) menuVR('ready'); else $('#begin').focus();
  },
  hands() { vrHands.forEach(h => ['relaxed', 'hold', 'fist', 'open'].forEach(k => h.show(k))); },
  async ready() { /* headset: build all scenes up front, so nothing freezes while it is on your head */
    const k = Object.keys(SCEN); $('#load').hidden = false; for (let i = 0; i < k.length; i++) { $('#loadname').textContent = `Getting scene ${i + 1} of ${k.length} ready`; const w = await loadWorld(k[i], p => this.bar((i + p) / k.length)); showWorld(w); sun.shadow.needsUpdate = true; await R.compileAsync(scene, cam).catch(() => 0); R.render(scene, cam); await new Promise(r => setTimeout(r, 30)); } await Promise.resolve(); this.hands(); $('#load').hidden = true; },
  begin() { pace.all = pace.time = 0; if (!S || S.live || S.over) return; $('#ready').hidden = true; menu3.hide(); Voice.stop(); S.live = true; S.when = Date.now(); W.amb(); S.def.begin(S); S.refresh(); hud.stations(); },
  leave() { if (S) { S.over = true; S = null; } hands().forEach(drop); Snd.stopAll(); hud.talk(null); $('#ready').hidden = true; this.home(); },
  async home() { this.show('home'); this.paint(); scrollTo(0, 0); await this.world(this.scen); resetWorld(W); fit(); },
  results(rec) { S = null; Snd.stopAll(); hands().forEach(drop); this.show('dash'); Dash.open(rec); scrollTo(0, 0); },
  async enterVR() {
    Snd.start(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['bounded-floor'] }); await R.xr.setSession(s); this.hands(); try { if (s.supportedFrameRates?.includes(72)) await s.updateTargetFrameRate(72); } catch { /* the headset picks its own rate */ } s.addEventListener('end', () => { [coach3, talk3, menu3, cap3].forEach(p => p.hide()); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); vr.k = 0; cam.scale.setScalar(1); const l = S && S.over && S.rec; Snd.stopAll(); if (S) { S.over = true; S = null; } setTimeout(() => { fit(); l ? this.results(l) : this.home(); }, 50); }); this.show('sim'); setTimeout(() => this.start(this.any ? 'any' : this.scen, this.mode), 500); } catch (e) { $('#vrnote').textContent = 'VR did not start: ' + e.message; }
  }
};
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { App.mode = b.dataset.mode; App.paint(); });
$('#start').onclick = () => App.start(App.any ? 'any' : App.scen, App.mode); $('#startvr').onclick = () => App.enterVR(); $('#begin').onclick = () => App.begin(); $('#leave').onclick = () => App.leave(); $('#putdown').onclick = () => drop(desk); $('#usebtn').onclick = () => S?.def.use?.(S, desk);
$('#todash').onclick = () => { App.show('dash'); Dash.open(); scrollTo(0, 0); };
$('#sound').onclick = e => { const on = !Snd.on; Snd.mute(!on); e.target.setAttribute('aria-pressed', on); }; $('#voice').onclick = e => { Voice.on = !Voice.on; if (!Voice.on) Voice.stop(); e.target.setAttribute('aria-pressed', Voice.on); };
const checkVR = async () => { const ok = navigator.xr && await navigator.xr.isSessionSupported('immersive-vr').catch(() => false); $('#startvr').disabled = !ok; $('#vrnote').textContent = ok ? (LITE ? 'Ready. Press Start in VR.' : 'VR headset found. Put it on and press Start in VR.') : 'No VR headset found. Open this page in the headset\'s own browser, or connect the headset to this computer.'; };
checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR);
(async () => { if (document.fonts) await Promise.race([Promise.all([document.fonts.load('800 40px Overpass'), document.fonts.load('600 20px Overpass')]), new Promise(r => setTimeout(r, 2500))]).catch(() => 0); App.paint(); $('#loadname').textContent = 'Loading people, rooms and voices'; await Assets.load(p => this.bar?.(p) ?? App.bar(p)); await Hands.load(); Hand.gloves(false); if (LITE) await App.ready(); await App.pick('ana'); R.setAnimationLoop(frame); })();
