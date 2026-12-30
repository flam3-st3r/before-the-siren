'use strict';
/* The three emergencies: what the user must do, how the patient reacts, how each action is measured.
   Medical basis: AHA 2025 adult choking guidance (5 back blows, then 5 abdominal thrusts), Red Cross
   anaphylaxis guidance (second dose if no better after 5 to 10 minutes) and Stop the Bleed
   (tourniquet 2 to 3 inches above the wound, tighten until bleeding stops, note the time). */
const step = (id, label, skill, w, target, o) => ({ id, label, skill, w, target, ...o });
const CALL = (name, word) => step('call', 'Send one person to call 911', 'Call', 2, 22, { crit: true, why: 'Pick one person and tell them exactly what to do. In a crowd, everybody waits for somebody else.', done: 'Clear order to one person. Help is on the way.' });
function askCall(S, look, word) {
  if (S.is('call')) { S.say('hp', 'They are on their way. Keep going, tell me what you need.'); return; }
  S.ask(S.w.hp.name, [
    { t: `You, ${look}: call 911, say "${word}", and put it on speaker.`, f: () => { S.w.hp.go('phone', .9); S.after(.6, () => S.w.phone.visible = true); Snd.cloth(S.w.hp.at('wristR', V())); S.complete('call', 1); S.after(.9, () => { S.say('hp', 'Calling 911 now. You are on speaker.'); S.say('call', '911. An ambulance is on the way. Stay on the line.', true); }); } },
    { t: 'Can somebody please help?', f: () => { S.mistake('Nobody moved. Speak to one person and give one clear job.', .06); S.after(.8, () => S.say('hp', 'Who, me? What should I do?')); } },
    { t: 'Wait, let us see if it passes first.', f: () => S.mistake('Waiting costs minutes the patient does not have. Call 911 now.', .12) }]);
}
const heldBy = id => hands().find(h => h.held?.id === id);
const close = (h, p, r) => (h.isDesk ? (M.down && M.over && M.body ? M.body.point.distanceTo(p) : 9) : h.pos.distanceTo(p)) < r;
const hhmm = S => { const d = new Date(Date.now() + (S.mem.jump || 0) * 1000); return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`; };

const SCEN = {
  /* ================= allergic reaction ================= */
  ana: {
    name: 'Severe allergic reaction', place: 'School cafeteria', world: 'cafeteria', patient: 'maya', helper: 'theo', patientAt: [.2, 0, 0], helperAt: [1.5, 0, .75], helperYaw: -1.15, look: 'breast',
    hero: [[1.75, 1.42, 2.55], [.42, .82, .12]], blurb: 'School cafeteria. Hives and a wheeze after a snack.',
    intro: 'Maya took a bite of a peanut bar. Now there are hives, a swollen face and a wheeze. You will learn how to stop anaphylaxis before the ambulance comes.',
    stations: [{ n: 'Stand in front', p: [.15, 2.95], h: 1.6, look: [.35, .85, 0] }, { n: 'Kneel beside Maya', p: [-.98, 1.42], vr: [-.58, 1.4], h: 1.02, look: [.12, .16, 1.38] }, { n: 'At the feet', p: [.05, 3.1], vr: [.2, 2.55], h: 1.25, look: [.1, .1, 1.5] }],
    steps: [
      step('check', 'Find out what happened', 'Assess', 1, 10, { why: 'Skin signs plus trouble breathing or faintness, soon after eating, means anaphylaxis.', done: 'Right question. This is anaphylaxis.' }),
      CALL('Theo'),
      step('lie', 'Lay Maya flat', 'Treat', 2, 34, { why: 'Blood pressure is falling. Standing or walking now can stop the heart.', done: 'Flat on the back, blood stays near the heart.' }),
      step('cap', 'Pull off the blue safety cap', 'Treat', 1, 46, { why: 'The needle cannot fire while the blue cap is on. Keep your thumb off both ends.', done: 'Cap off. It is ready to fire.' }),
      step('inject', 'Inject the outer thigh', 'Treat', 4, 58, { crit: true, why: 'The outer thigh muscle takes up epinephrine fastest. It works through clothing.' }),
      step('legs', 'Raise the legs', 'Treat', 1, 74, { why: 'Raised legs send blood back to the heart and brain.', done: 'Legs raised.' }),
      step('watch', 'Check breathing again', 'Monitor', 1, 88, { why: 'Epinephrine wears off. Stay, watch, and be ready to repeat.', done: 'Good. Keep watching until help arrives.' }),
      step('second', 'Give the second injector', 'Treat', 3, 114, { crit: true, if: S => S.mem.relapse, why: 'No better 5 to 10 minutes after the first dose and no ambulance yet: give a second dose.' }),
      step('report', 'Report to 911', 'Monitor', 1, 128, { why: 'The crew needs the drug, the dose count and the time.', done: 'Clear handover: what, where and when.' })],
    build(w) {
      const p = GEAR.pouch(); p.position.set(-.4, 0, 1.85); p.rotation.y = 4.07; w.g.add(p); blobShadow(w.g, -.4, 1.85, .42, .32, .5);
      for (const [i, dx] of [[1, -.045], [2, .045]]) { const o = GEAR.injector(), a = V(0, .037, dx).applyAxisAngle(V(0, 1, 0), 4.07); addItem(w, 'inj' + i, o, 'Auto-injector', [-.4 + a.x, a.y, 1.85 + a.z], [Math.PI / 2, 0, -Math.PI / 2 + 4.07], { hold: 'rod', r: .06, tipLen: 0, hover: .16, contact: .072 }); }
      addItem(w, 'pack', GEAR.backpack(), 'Backpack', [-.62, 0, .62], [0, .7, 0], { r: .22, mid: .15, off: .16, hover: .25, contact: .16 }); addItem(w, 'pills', GEAR.pills(), 'Allergy tablets', [-.72, 0, 2.12], [0, .5, 0], { r: .065, mid: .03, off: .03 }); addItem(w, 'water', GEAR.water(), 'Water bottle', [-.42, 0, 2.2], [0, 0, 0], { hold: 'rod', r: .08, mid: .09, gripAt: V(0, .09, 0) });
      w.hots.push({ id: 'cap', name: 'Blue cap', r: .05, on: () => inVR() && vrHands.some(h => /^inj/.test(h.held?.id) && h.held.obj.cap.visible), at: v => { const h = vrHands.find(h => /^inj/.test(h.held?.id)); return h.held.obj.localToWorld(v.set(0, .066, 0)); }, act: S => S.def.use(S, vrHands.find(h => /^inj/.test(h.held?.id))) });
    },
    reset(w) { w.pt.set('sit'); w.pt.worry = 1; for (const i of ['inj1', 'inj2']) { w.items[i].obj.cap.visible = true; w.items[i].fired = 0; } w.pt.pain = .15; w.pt.onBreath = inh => { if (inh && App.view === 'sim' && S?.live && !w.pt.talking) Snd.breath(w.pt.wheeze, w.pt.at('mouth', V()), 1 / w.pt.breathRate); }; this.look3(w, .5); },
    look3(w, s) { const u = w.pt.U; u.uHives.value = clamp(s * 1.25); u.uSwell.value = clamp(s * 1.3, 0, 1.2); u.uPallor.value = clamp(s * .8); u.uCyan.value = clamp((s - .7) * 2); w.pt.wheeze = s; w.pt.breathRate = .27 + s * .32; w.pt.breathAmp = .005 + s * .004; w.pt.jaw = s * .06; w.pt.pain = s * .3; w.pt.eyesClosed = clamp((s - .8) * 3, 0, .7); },
    idle: [['pt', 'I cannot get enough air.', S => S.mem.sev > .4], ['pt', 'My lips feel huge.', S => !S.is('inject')], ['pt', 'Please hurry.', S => !S.is('inject')], ['hp', 'Maya, stay with us!', S => S.mem.sev > .4 && S.is('lie')], ['hp', 'What is happening to her face?', S => !S.is('call')]],
    begin(S) { S.mem.sev = .42; S.mem.relapse = S.cert ? Math.random() < .6 : true; S.after(1, () => S.say('pt', 'I ate that bar... my throat feels tight. I feel dizzy.')); },
    where: S => ({ check: 0, call: 0, report: -1 })[S.next()?.id] ?? 1,
    zone: b => /shoulder|chest|arm/.test(b.zone) && S.w.pt.state === 'sit' ? 'Shoulder' : ({ head: 'Maya', belly: 'Abdomen', hips: 'Hip', wrist: 'Wrist', chest: 'Chest', arm: 'Arm' })[b.zone] || (/thigh/.test(b.zone) ? 'Thigh' : 'Lower leg'),
    touch(S, e) {
      const m = S.mem, pt = S.w.pt; if (e.person === S.w.hp) { if (S.is('inject') && (S.is('second') || (S.is('watch') && !m.relapse)) && !S.is('report')) this.report(S); else askCall(S, 'in the red shirt', 'anaphylaxis'); return; }
      if (pt.state === 'sit' && /shoulder|chest|arm|back/.test(e.zone)) { pt.go('slide', 1.4, 'lie', 1.5); Snd.cloth(pt.at('breast', V())); S.complete('lie', 1); S.after(1, () => S.say('pt', 'Okay... lying down.')); return; }
      if (!/head|wrist|chest/.test(e.zone)) return;
      if (!S.is('check')) S.ask('Maya', [
        { t: 'Are you allergic to anything? Do you carry an auto-injector?', f: () => { S.complete('check', 1); S.after(.7, () => S.say('pt', 'Peanuts. The injectors are in my orange pouch, on the floor.')); } },
        { t: 'Let us walk outside and get some air.', f: () => { S.mistake('Walking can make the blood pressure collapse. Keep Maya still and low.', .2, true); m.sev += .08; } }, { t: 'Drink some water, you will be fine.', f: () => S.mistake('Give nothing by mouth. The throat is swelling.', .1) }]);
      else if (S.is('inject') && !S.is('watch')) S.ask('Maya', [
        { t: 'How does your breathing feel now? I am staying with you.', f: () => { S.mem.wait = true; S.complete('watch', 1); S.after(.6, () => S.say('pt', 'A little easier... still shaky.')); S.after(3.2, () => this.jump(S)); } },
        { t: 'You look better. You can get up now.', f: () => S.mistake('Keep Maya lying down until the ambulance crew takes over.', .15) }, { t: 'I will go and find a teacher. Wait here.', f: () => S.mistake('Never leave the patient alone. Symptoms can come back.', .12) }]);
      else S.say('pt', m.sev > .5 ? 'Hard... to breathe...' : 'Thank you... stay here.');
    },
    jump(S) { S.skip('5 minutes later', () => { S.mem.wait = false; S.mem.jump = 300; S.mem.epi = 0; S.mem.sev = S.mem.relapse ? .66 : .12; S.after(.8, () => S.mem.relapse ? S.say('pt', 'It is coming back... my chest is tight.') : S.say('pt', 'I can breathe. I feel much better.')); S.after(4.4, () => S.say('hp', S.mem.relapse ? 'The ambulance is still five minutes away!' : 'The ambulance is outside. 911 wants a report.')); }); },
    report(S) { const n = S.is('second') ? 'two doses' : 'one dose'; S.say('call', 'The crew is close. What should I tell them?'); S.ask('911, on speaker', [{ t: `Anaphylaxis from peanuts. ${n[0].toUpperCase() + n.slice(1)} of epinephrine in the outer thigh, last at ${S.mem.epiAt}. Awake and lying flat.`, f: () => { S.complete('report', 1); S.say('call', 'Got it. They are at the door.'); S.finish(true, 'The ambulance crew takes over. Maya is stable.'); } }, { t: 'Maya had an allergy thing but we gave some medicine.', f: () => { S.complete('report', .3, [], 'Too vague. Name the drug, the number of doses and the time.'); S.finish(true, 'The ambulance crew takes over. Maya is stable.'); } }, { t: 'Everything is fine now, you can cancel the ambulance.', f: () => S.mistake('Never cancel. Symptoms can return hours later, so hospital care is needed.', .2, true) }]); },
    useLabel: (S, it) => /^inj/.test(it.id) && it.obj.cap.visible ? 'Pull off blue cap' : null,
    use(S, h) { const it = h?.held; if (!it || !/^inj/.test(it.id) || !it.obj.cap.visible) return; it.obj.cap.visible = false; Snd.click(h.pos); S.complete('cap', 1); S.refresh(); },
    drop(S, it, h) { if (it.id === 'pack' && !h.isDesk && S.w.pt.at('feet', V()).distanceTo(h.pos) < .5) return this.legs(S, it); if (it.fired) { it.used = true; } return false; },
    legs(S, it) { const pt = S.w.pt; if (!/^lie/.test(pt.state)) { S.mistake('Lay Maya flat first, then raise the legs.', .03); return false; } if (it.held) it.held.held = null; it.held = null; it.used = true; S.w.g.attach(it.obj); it.obj.position.set(.2, 0, 1.83); it.obj.rotation.set(0, 0, 0); pt.go('lieup', 1); Snd.cloth(pt.at('feet', V())); S.complete('legs', 1); return true; },
    tick(S, dt) {
      const m = S.mem, w = S.w, pt = w.pt; if (m.epi) { m.sev = Math.max(.3, m.sev - dt * .02); } else m.sev = Math.min(S.cert ? 1.01 : .72, m.sev + dt * (S.is('second') ? -.05 : S.cert ? .0042 : .0012)); if (m.sev < .12) m.sev = .12; this.look3(w, m.sev);
      if (m.sev >= 1) { pt.eyesClosed = 1; S.finish(false, 'Maya lost consciousness. Epinephrine came too late.'); return; }
      const b = heldBy('pack'); if (b && b.isDesk && M.down && M.body && /shin|thigh/.test(M.body.zone)) { this.legs(S, b.held); M.down = false; return; }
      for (const [id, t] of [['pills', 'Tablets are too slow for anaphylaxis. Epinephrine is the only first treatment.'], ['water', 'Give nothing by mouth. The throat is swelling.']]) { const h = heldBy(id); if (h && close(h, pt.at('mouth', V()), .2)) { S.mistake(t, .15); drop(h); } }
      for (const h of hands()) { const it = h.held; if (it && /^inj/.test(it.id)) this.inject(S, it, h, dt); }
    },
    inject(S, it, h, dt) {
      const pt = S.w.pt, m = S.mem, tip = it.obj.localToWorld(V(0, -.078, 0)), ax = it.obj.localToWorld(V(0, 0, 0)).sub(tip).normalize().negate(); let best = null;
      for (const s of ['L', 'R']) { const a = pt.bones['th' + s].localToWorld(pt.thOff[s].clone()), b = pt.bones['sh' + s].localToWorld(pt.thOff[s].clone()), d = b.clone().sub(a), t = tip.clone().sub(a).dot(d) / d.lengthSq(), c = a.clone().addScaledVector(d, clamp(t)), r = tip.clone().sub(c), g = r.length() - pt.R.th; if (!best || g < best.g) best = { s, t, g, n: r.normalize() }; }
      const press = h.isDesk ? M.down && M.body && /thigh|shin|hips|belly|chest|arm|head|wrist/.test(M.body.zone) && h.obj.position.distanceTo(M.body.point) < .1 : best.g < .008;
      if (!it.fired) {
        if (!press || it.block) { if (!press) it.block = false; return; } it.block = true;
        if (it.obj.cap.visible) { S.mistake('The blue safety cap is still on. Pull it off first.', .05); return; }
        if (h.isDesk && !/thigh/.test(M.body.zone) || best.t < -.02 || best.t > 1.02) { S.mistake('Only the outer thigh. Take it away from there.', .2, true); return; }
        const ang = Math.acos(clamp(-ax.dot(best.n), -1, 1)) * 57.3; if (ang > 115) { S.mistake('Wrong way round! The needle comes out of the orange end.', .25, true); return; } if (S.is('inject') && !S.mem.jump) { S.mistake('Wait. A second dose is only for symptoms that last 5 minutes or more.', .1); return; } if (S.is('inject') && !m.relapse) { S.mistake('Maya is better. A second dose is not needed.', .1); return; }
        const out = pt.dir('thigh' + best.s, V()), front = V(0, 0, 1).transformDirection(pt.bones['th' + best.s].matrixWorld), c = best.n.dot(out), f = best.n.dot(front), phi = Math.max(0, Math.acos(clamp(c, -1, 1)) * 57.3 - (f > 0 ? 50 : 12)), off = Math.hypot((best.t - .5) * 43, phi / 57.3 * 8.8); it.fired = 1; it.hold = 'rod'; m.shot = { off, ang: h.isDesk ? 0 : ang, t: 0, it, s: best.s, n: 0 }; Snd.click(tip); h.buzz(1, 90); pt.kick(-.35); if (!S.cert) { hud.caption('', 'Click! Keep holding.', 1200); Voice.say('coach', 'Click! Keep holding.', { urgent: true }); }
      } else if (m.shot && m.shot.it === it) {
        const q = m.shot; if (press || (!h.isDesk && best.g < .035)) { q.t += dt; const n = Math.floor(q.t); if (n > q.n && n < 4) { q.n = n; h.buzz(.3, 25); if (!S.cert) { hud.caption('', ['', '1', '2', '3. You can take it away now.'][n], 1300); Voice.say('coach', ['', 'count a', 'count b', '3. You can take it away now.'][n], { urgent: true }); } } }
        else {
          m.shot = null; it.used = true; const q1 = q.t >= 3 ? 1 : q.t >= 1.5 ? .6 : .3, q2 = q.off <= 5 ? 1 : q.off <= 11 ? .7 : .35, q3 = q.ang <= 25 ? 1 : .7, id = S.is('inject') ? 'second' : 'inject'; m.epi = id === 'inject' ? 1 : 0; m.epiAt = hhmm(S);
          S.complete(id, q1 * .5 + q2 * .35 + q3 * .15, [{ n: 'Hold time', v: +q.t.toFixed(1), u: 's', lo: 3, hi: null, max: 8 }, { n: 'Distance from mid outer thigh', v: +q.off.toFixed(1), u: 'cm', lo: 0, hi: 5, max: 20 }, ...(h.isDesk ? [] : [{ n: 'Tilt', v: Math.round(q.ang), u: '°', lo: 0, hi: 25, max: 90 }])], q.t < 3 ? `Held ${q.t.toFixed(1)} s. Hold for the full 3 seconds next time.` : q.off > 5 ? `Dose given, but ${q.off.toFixed(0)} cm off. Aim for the middle of the outer thigh.` : 'Full dose in the right place.'); drop(h); S.after(1.2, () => S.say('pt', 'Ow... okay.'));
        }
      }
    },
    mark(S) {
      if (S.mem.shot || S.mem.wait) return null; const n = S.next()?.id, w = S.w, pt = w.pt, P = V(), it = () => { const h = hands().find(h => /^inj/.test(h.held?.id) && !h.held.fired); if (h) return h.held.obj.cap.visible ? (inVR() ? { p: h.held.obj.localToWorld(P.set(0, .066, 0)), s: .6 } : null) : { p: pt.at('thighR', P), dir: pt.dir('thighR', V()).negate() }; const o = [w.items.inj1, w.items.inj2].find(i => !i.fired); return o && { p: o.obj.getWorldPosition(P), s: 1.1 }; };
      if (n === 'check' || n === 'watch') return { p: pt.at('face', P), s: 2 }; if (n === 'call' || n === 'report') return { p: w.hp.at('face', P), s: 2 }; if (n === 'lie') return { p: pt.at('shoulderR', P), s: 1.4 }; if (n === 'legs') return heldBy('pack') ? { p: pt.at('feet', P), s: 2.4 } : { p: w.items.pack.obj.getWorldPosition(P).setY(.2), s: 2.6 }; if (n) return it();
    }
  },

  /* ================= choking ================= */
  choke: {
    name: 'Choking adult', place: 'Restaurant', world: 'restaurant', patient: 'daniel', helper: 'ana', patientAt: [.75, 0, .15], helperAt: [-.75, 0, .75], helperYaw: 1.05, look: 'breast',
    hero: [[2.15, 1.55, 2.35], [.5, 1.08, .0]], blurb: 'Restaurant. A guest grips their throat, silent.',
    intro: 'Daniel stood up from the table and cannot speak or cough. You will learn the current method: 5 back blows, then 5 abdominal thrusts, and repeat.',
    stations: [{ n: 'Stand in front', p: [.55, 2.6], h: 1.6, look: [.45, 1.15, 0] }, { n: 'Beside Daniel', p: [1.98, -.12], vr: [1.27, -.16], vlook: [.75, 1.2, .1], h: 1.5, look: [.75, 1.14, .12] }, { n: 'Right behind him', p: [1.72, -.62], vr: [.75, -.36], vlook: [.75, 1.2, 1], h: 1.52, look: [.78, 1.1, .2] }],
    steps: [
      step('check', 'Ask: are you choking?', 'Assess', 1, 8, { why: 'If they can cough or talk, let them cough. Silence means the airway is blocked.', done: 'No voice, no cough: the airway is fully blocked.' }),
      CALL('Ana'),
      step('lean', 'Bend Daniel forward', 'Treat', 1, 25, { why: 'Leaning forward lets the food fall out, not deeper in.', done: 'Good. Now the food can come out.' }),
      step('blows', 'Give 5 back blows', 'Treat', 4, 38, { crit: true, count: 1, why: 'Each blow is a separate try to shake the food loose.' }),
      step('thrusts', 'Give 5 abdominal thrusts (Heimlich)', 'Treat', 4, 58, { crit: true, count: 1, why: 'A fast pull in and up pushes air out of the lungs like a cork.' }),
      step('blows2', 'Repeat 5 back blows', 'Treat', 2, 74, { count: 1, if: S => S.mem.need > 1, why: 'Keep alternating until it clears.' }), step('thrusts2', 'Repeat 5 abdominal thrusts', 'Treat', 2, 92, { count: 1, if: S => S.mem.need > 1, why: 'Keep alternating until it clears.' }),
      step('after', 'Tell Daniel what comes next', 'Monitor', 1, 96, { why: 'Thrusts can hurt organs inside, and bits of food can stay behind.', done: 'Right. A doctor must check for hidden injuries.' })],
    build(w) { addItem(w, 'water', GEAR.glass(), 'Glass of water', [.06, .757, -.68], [0, 0, 0], { hold: 'rod', r: .07, mid: .06, gripAt: V(0, .06, 0) }); w.food = mk(new THREE.SphereGeometry(.014, 24, 18).scale(1.3, .8, 1), paintMat('#5a2c1a', .4), 0, -5, 0, w.g); w.fv = V(); },
    reset(w) { w.pt.set('choke'); w.pt.pull = 0; [...vrHands, desk, desk2].forEach(h => { h.snap(null); h.cuff.scale.y = .16; h.cuff.visible = !h.isDesk; }); desk2.obj.visible = false; w.pt.worry = 1; w.pt.jaw = .16; w.food.position.y = -5; w.fly = false; w.pt.onBreath = null; w.pt.pain = .45; w.pt.breathAmp = .002; w.pt.U.uCyan.value = .25; },
    begin(S) { Object.assign(S.mem, { n: 0, phase: 'blows', need: S.cert ? (Math.random() < .5 ? 1 : 2) : 1, cyc: 0, sev: .08, q: [], hs: new Map() }); S.after(.8, () => Snd.choke()); S.after(1.6, () => S.say('hp', 'Something is wrong with table four!')); },
    idle: [['hp', 'Is he choking? Oh no.', S => !S.is('call')], ['hp', 'He is turning blue!', S => S.mem.sev > .3 && !S.mem.clear], ['hp', 'Hold on, Daniel!', S => !S.mem.clear && S.is('call')]],
    where: S => ({ check: 0, call: 0, after: -1, thrusts: 2, thrusts2: 2 })[S.next()?.id] ?? 1,
    zone: b => ({ back: 'Back', belly: 'Abdomen', shoulder: 'Shoulder', head: 'Daniel', chest: 'Chest', arm: 'Arm', wrist: 'Hand' })[b.zone] || 'Leg',
    /* from the side the mouse works on the middle plane of the body, so back and belly can both be reached */
    deskBody(S, r, b) {
      const pt = S.w.pt; if (Math.abs(cam.position.x - pt.obj.position.x) < .75) return b && b.person === pt && b.zone === 'chest' && b.n.z < -.3 ? { ...b, zone: 'back' } : b; const k = (pt.obj.position.x - r.origin.x) / r.direction.x; if (k < 0) return b; const P = r.origin.clone().addScaledVector(r.direction, k); if (b && b.person === pt && b.zone === 'head') return b;
      for (const [z, a, d] of [['back', 'back', .19], ['belly', 'belly', .15], ['shoulder', 'shoulderL', .17]]) { const q = pt.at(a, V()), n = z === 'shoulder' ? V(1, .5, 0).normalize() : pt.dir(a, V()); q.x = z === 'shoulder' ? q.x : pt.obj.position.x; const e = P.clone(); if (z === 'shoulder') e.x = q.x; if (e.distanceTo(q) < d) { const g = e.clone().sub(q), pn = z === 'shoulder' ? 0 : g.dot(n); return { person: pt, zone: z, point: e.addScaledVector(n, -pn), n, up: V(0, 1, 0).transformDirection(pt.bones.chest.matrixWorld) }; } } return b;
    },
    gesture: (S, b) => !b || b.person !== S.w.pt || S.mem.clear ? null : b.zone === 'back' ? 'strike' : b.zone === 'belly' ? 'pull' : null,
    touch(S, e) {
      const m = S.mem, pt = S.w.pt; if (e.person === S.w.hp) { askCall(S, 'in the white jacket', 'an adult is choking'); return; }
      if (m.clear) { if (S.is('after')) return; S.ask('Daniel', [{ t: 'You need to see a doctor today. The thrusts can injure you inside.', f: () => { S.complete('after', 1); S.say('pt', 'I will go today. Thank you.'); S.finish(true, 'Daniel can breathe and talk, and is going to be checked by a doctor.'); } }, { t: 'All good! Enjoy the rest of your dinner.', f: () => { S.complete('after', .1, [], 'Always send them to a doctor after abdominal thrusts.'); S.finish(true, 'Daniel can breathe. But nobody told Daniel to get checked.'); } }, { t: 'Drink this and lie down for a while.', f: () => S.mistake('No drinks yet, and do not leave it at that. A doctor needs to check.', .06) }]); return; }
      if (/shoulder|breast/.test(e.zone) || (e.zone === 'chest' && e.hand && !e.hand.isDesk)) { if (!m.clear && pt.state !== 'lean') { pt.go('lean', .75); Snd.cloth(pt.at('shoulderL', V())); S.complete('lean', 1); } return; } if (!/head|chest|arm|wrist/.test(e.zone)) return;
      if (!S.is('check')) S.ask('Daniel', [{ t: 'Are you choking? Can you speak or cough?', f: () => { pt.shake = 1; Snd.choke(); S.after(1.3, () => pt.shake = 0); S.complete('check', 1); hud.caption('Daniel', '(shakes head, no sound comes out)'); } }, { t: 'Here, drink some water.', f: () => S.mistake('Water cannot pass. It can make the block worse.', .15) }, { t: 'Lift your arms up and stay calm.', f: () => S.mistake('Lifting the arms does nothing. Check if he can speak or cough.', .08) }]);
    },
    front(S) { const p = cam.getWorldPosition(V()); return p.z - S.w.pt.obj.position.z > .55; },
    tick(S, dt) {
      const m = S.mem, pt = S.w.pt; if (m.clear) { m.sev = Math.max(0, m.sev - dt * .3); pt.U.uCyan.value = m.sev; this.hug(S, dt); return; }
      m.sev += dt / (S.cert ? 118 : 420); if (!S.cert) m.sev = Math.min(m.sev, .72); pt.U.uCyan.value = clamp(.2 + m.sev); pt.jaw = .15 + .06 * Math.sin(S.t * 3); pt.eyesClosed = clamp((m.sev - .75) * 2.4, 0, .6); m.ch = (m.ch || 1) - dt; if (m.ch < 0) { m.ch = rnd(1.6, 2.8); Snd.choke(); pt.kick(.25); }
      if (m.sev >= 1) { pt.go('limp', 1.3); pt.eyesClosed = 1; Snd.thump(); S.finish(false, 'Daniel passed out before the airway was clear. Next step would be CPR.'); return; }
      const wt = heldBy('water'); if (wt && close(wt, pt.at('mouth', V()), .22)) { S.mistake('Water cannot pass. It can make the block worse.', .15); drop(wt); }
      const back = pt.at('back', V()), bn = pt.dir('back', V()), bel = pt.at('belly', V()), fn = pt.dir('belly', V()), upv = V(0, 1, 0).transformDirection(pt.bones.chest.matrixWorld);
      for (const h of hands()) {
        if (h.held || m.hug) continue; const s = m.hs.get(h) || m.hs.set(h, { arm: false, pk: 0 }).get(h), r = h.pos.clone().sub(back), dep = r.dot(bn), lat = r.addScaledVector(bn, -dep).length(), v = -h.vel.dot(bn); s.pk = Math.max(v, s.pk * Math.exp(-dt * 12)); if (h.isDesk && M.over?.body?.zone !== 'back' && !M.strike) s.arm = false; else if (dep > .11 && lat < .4) s.arm = true;
        if (s.arm && dep < .055 && lat < .24) { s.arm = false; if (s.pk > .45) this.blow(S, s.pk, lat * 100); s.pk = 0; }
      }
      this.hug(S, dt);
    },
    behind(S) { const p = cam.getWorldPosition(V()).sub(S.w.pt.obj.position); return hands()[0].isDesk ? p.z < .1 : p.z < -.08 && Math.abs(p.x) < .4; },
    /* the grip: a fist just above the belly button, held by the other hand; both hands move him together */
    hug(S, dt) {
      const m = S.mem, pt = S.w.pt, H = hands(), d0 = H[0].isDesk, bel = pt.at('belly', V()), both = d0 ? H[0].grip && M.body?.zone === 'belly' && !H[0].held : H.every(h => h.grip && !h.held), mid = d0 ? H[0].pos.clone() : H[0].pos.clone().add(H[1].pos).multiplyScalar(.5), G = m.hug, off = () => { if (!m.hug) return; m.hug = null; pt.pull = 0; H.forEach(h => { h.snap(null); h.cuff.scale.y = .16; h.cuff.visible = !h.isDesk; }); desk2.obj.visible = false; };
      if (!both || m.clear && S.t - m.pq > .5 || G && !d0 && (H[0].pos.distanceTo(H[1].pos) > .42 || mid.distanceTo(G.p) > .5)) { off(); if (!d0) { const one = H.find(h => h.grip && !h.held && h.pos.distanceTo(bel) < .19); if (one && m.phase === 'thrusts' && !m.clear) { m.one = (m.one || 0) + dt; if (m.one > .9 && S.t - (m.oneT || -9) > 5) { m.oneT = S.t; if (!S.cert) Voice.say('coach', 'One hand is not enough.', { urgent: true, show: () => hud.toast(shown('coach', 'One hand is not enough.'), 'fix') }); } } else m.one = 0; } return; }
      if (!G) {
        if (mid.distanceTo(bel) > .24 || !d0 && H.some(h => h.pos.distanceTo(bel) > .3) || m.clear) return; if (!this.behind(S)) { if (S.t - (m.bt || -9) > 3) { m.bt = S.t; S.mistake('Move behind Daniel first. Thrusts are given from behind.', .03); } return; }
        const up = V(0, 1, 0), fn = pt.dir('belly', V()); m.hug = { p: mid.clone(), last: mid.clone(), fn, up, off: Math.abs(mid.clone().sub(bel).dot(up)) * 100, v: 0, pk: 0, hit: false, inn: 0, u: 0 }; H.forEach(h => h.buzz(.35, 40)); Snd.cloth(bel); if (pt.state === 'lean') pt.go('brace', .4); return this.grip2(S, 0);
      }
      const d = mid.clone().sub(G.p), inn = -d.dot(G.fn), up = d.dot(G.up), k = inn * .62 + up * .72, sp = mid.distanceTo(G.last) / Math.max(dt, .001); G.last.copy(mid); G.v = lerp(G.v, sp, .5); G.pk = Math.max(G.pk * Math.exp(-dt * 5), G.v); pt.pull = clamp(k / .085, -.12, 1.12);
      if (!G.hit && k > .052) { G.hit = true; this.thrust(S, G.pk, G.off, Math.max(0, up) / Math.max(.001, Math.max(0, inn) + Math.max(0, up))); } else if (G.hit && k < .022) { G.hit = false; G.pk = 0; G.off = Math.abs(mid.clone().sub(pt.at('belly', V())).dot(G.up)) * 100 * .5 + G.off * .5; } this.grip2(S, k);
    },
    grip2(S) { /* where the two hands sit on his body */
      const m = S.mem, pt = S.w.pt, H = hands(), d0 = H[0].isDesk, A = d0 ? desk : vrHands[1], B = d0 ? desk2 : vrHands[0], b = pt.at('belly', V()), bq = pt.bones.spine.getWorldQuaternion(new THREE.Quaternion()), v = (x, y, z) => V(x, y, z).applyQuaternion(bq), Q = (X, Y, Z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), z = v(0, 0, 1), sink = -.034 * clamp(pt.pl || 0);
      if (d0) { desk2.obj.visible = true; desk2.obj.position.copy(b); desk2.obj.quaternion.identity(); desk2.obj.updateMatrixWorld(true); }
      /* forearms come around both sides of his waist: f = where the fingers point, t = thumb side, n = palm */
      const f1 = V(.85, .12, .5).normalize(), t1 = V(.5, 0, -.85), n1 = t1.clone().cross(f1).normalize(), f2 = V(-.82, .1, .56).normalize(), n2 = V(-.56, 0, -.82), t2 = n2.clone().cross(f2).normalize(), w = u => u.applyQuaternion(bq).normalize(), fix = (X, Y) => { w(X); w(Y); const Z = X.clone().cross(Y).normalize(); return Q(X, Z.clone().cross(X).normalize(), Z); };
      A.show('fist'); A.snap(b.clone().addScaledVector(z, .034 + sink), fix(n1.negate(), f1.negate())); B.show('clutch'); B.snap(b.clone().addScaledVector(z, .088 + sink).add(v(.006, .004, 0)), fix(n2, f2.negate())); for (const h of [A, B]) { h.cuff.visible = true; h.cuff.scale.y = .3; } if (d0) arm.visible = false;
    },
    blow(S, v, off) {
      const m = S.mem, pt = S.w.pt; if (this.front(S)) { S.mistake('Move beside and a little behind Daniel first.', .03); return; } Snd.thump(clamp(v / 3, .3, 1)); hands().forEach(h => h.buzz(1, 70)); pt.kick(clamp(v * .45, .3, 1.5)); S.after(.12, () => Snd.choke());
      if (m.phase !== 'blows') { if (S.t - (m.pq || 0) > 2 && off < 14) S.mistake('After 5 back blows, switch to 5 abdominal thrusts.', .05); return; }
      if (v < 1.4) { if (!S.cert) Voice.say('coach', 'Too soft to help. Strike harder.', { urgent: true, show: () => hud.toast(shown('coach', 'Too soft to help. Strike harder.'), 'fix') }); m.soft = (m.soft || 0) + 1; return; }
      m.q.push({ v, off }); m.n++; if (!S.cert) S.count(m.n); S.refresh(); if (m.n < 5) return; const a = m.q, avO = a.reduce((x, y) => x + y.off, 0) / 5, avV = a.reduce((x, y) => x + y.v, 0) / 5, ln = pt.state === 'lean'; m.q = []; m.n = 0; m.phase = 'thrusts'; m.pq = S.t;
      S.complete(m.cyc ? 'blows2' : 'blows', (avO <= 7 ? 1 : avO <= 12 ? .7 : .4) * .5 + (avV >= 1.8 ? 1 : .7) * .3 + (ln ? .2 : 0) - Math.min(.2, (m.soft || 0) * .04), [{ n: 'Distance from between shoulder blades', v: +avO.toFixed(1), u: 'cm', lo: 0, hi: 7, max: 24 }, { n: 'Strike speed', v: +avV.toFixed(1), u: 'm/s', lo: 1.8, hi: null, max: 5 }], !ln ? 'Five blows, but Daniel was upright. Bend him forward first.' : avO > 7 ? 'Five blows. Aim closer to the middle, between the shoulder blades.' : 'Five firm blows in the right place.'); S.after(.5, () => pt.go('brace', .6));
    },
    thrust(S, v, off, dir) {
      const m = S.mem, pt = S.w.pt; Snd.thump(clamp(v / 2, .35, 1), true); hands().forEach(h => h.buzz(1, 110)); S.after(.07, () => m.clear || Snd.choke());
      if (m.phase !== 'thrusts') { if (S.t - (m.pq || 0) > 2) S.mistake('Start with 5 back blows, then 5 thrusts.', .05); return; }
      if (v < .45) { m.weak = (m.weak || 0) + 1; if (!S.cert) Voice.say('coach', 'Pull harder.', { urgent: true, show: () => hud.toast(shown('coach', 'Pull harder.'), 'fix') }); return; }
      m.q.push({ v, off, dir }); m.n++; const last = m.n === 5 && m.cyc + 1 >= m.need; if (!S.cert && !last) S.count(m.n); S.refresh(); if (m.n < 5) return; const a = m.q, av = k => a.reduce((x, y) => x + y[k], 0) / 5, avO = av('off'), up = av('dir'), avV = av('v'), good = up > .15 && up < .9; m.q = []; m.n = 0; m.cyc++; m.phase = 'blows'; m.pq = S.t;
      if (last) this.clear(S); /* the last pull is the one that frees it */
      S.complete(m.cyc > 1 ? 'thrusts2' : 'thrusts', (avO <= 6 ? 1 : avO <= 10 ? .7 : .4) * .5 + (good ? .3 : .12) + (avV >= .8 ? .2 : .1) - Math.min(.2, (m.weak || 0) * .04), [{ n: 'Distance from spot above navel', v: +avO.toFixed(1), u: 'cm', lo: 0, hi: 6, max: 20 }, { n: 'Pull speed', v: +avV.toFixed(1), u: 'm/s', lo: .8, hi: null, max: 3 }], avO > 6 ? 'Five thrusts. Place the fist closer to just above the navel.' : !good ? 'Five thrusts. Pull in and up together.' : 'Five strong thrusts, in and up.');
      if (!last) S.after(.7, () => pt.go('lean', .7));
    },
    clear(S) { const m = S.mem, w = S.w, pt = w.pt; m.clear = true; const p = pt.at('mouth', V()); w.food.position.copy(p); w.fv.set(rnd(-.25, .25), 1.1, 3.1); w.fly = true; pt.jaw = .4; pt.pain = .7; Snd.cough(); S.after(1.5, () => { Snd.gasp(); pt.jaw = .1; pt.pain = .15; pt.go('recover', .9); pt.breathRate = .6; pt.breathAmp = .011; pt.onBreath = i => i && S.live && !pt.talking && Snd.breath(0, pt.at('mouth', V()), 1 / pt.breathRate); }); S.after(4, () => { pt.worry = .3; pt.pain = 0; S.say('pt', 'I... I can breathe. Thank you.'); pt.go('stand', 1.3); pt.breathRate = .36; pt.jaw = 0; }); },
    always(w, dt) { if (!w.fly) return; w.fv.y -= 9.8 * dt; w.food.position.addScaledVector(w.fv, dt); if (w.food.position.y < .012) { w.food.position.y = .012; w.fv.y *= -.25; w.fv.multiplyScalar(.6); if (w.fv.length() < .1) w.fly = false; } },
    extra: S => [['Full cycles needed', S.mem.need]],
    mark(S) {
      const n = S.next()?.id, pt = S.w.pt, P = V(); if (n === 'check' || n === 'after') return { p: pt.at('face', P), s: 2 }; if (n === 'call') return { p: S.w.hp.at('face', P), s: 2 }; if (n === 'lean') return { p: pt.at('shoulderL', P), s: 1.3 };
      if (/blows/.test(n)) return { p: pt.at('back', P), s: 1.3, dir: pt.dir('back', V()).negate() }; if (/thrusts/.test(n)) return S.mem.hug ? null : { p: pt.at('belly', P), s: 1.2, dir: pt.dir('belly', V()).negate().multiplyScalar(.7).add(V(0, .7, 0)).normalize() };
    }
  },

  /* ================= severe bleeding ================= */
  bleed: {
    name: 'Severe leg bleeding', place: 'School workshop', world: 'workshop', patient: 'sam', helper: 'riley', patientAt: [.2, 0, .3], helperAt: [1.5, 0, .1], helperYaw: -1.1, look: 'breast',
    hero: [[-1.75, 1.5, 2.35], [.05, .34, .22]], blurb: 'School workshop. A deep cut, and the saw still runs.',
    intro: 'Sam slipped at the table saw and has a deep cut in the thigh. You will learn to make the area safe, press hard, and put on a tourniquet.',
    stations: [{ n: 'Stand back', p: [.1, 3.1], h: 1.6, look: [-.25, .6, 0] }, { n: 'At the saw', p: [-1.1, .62], vr: [-1.22, -.02], h: 1.5, look: [-1.7, .62, -.45] }, { n: 'Kneel beside Sam', p: [-.86, .66], vr: [-.5, .74], vlook: [.1, .1, .8], h: .98, look: [.0, .12, .82] }],
    steps: [
      step('safe', 'Stop the saw', 'Assess', 1, 9, { why: 'If you get hurt too, nobody can help Sam.', done: 'The area is safe.' }),
      step('gloves', 'Put on gloves', 'Assess', 1, 20, { why: 'Gloves protect both of you from infection.', done: 'Gloves on.' }),
      CALL('Riley'),
      step('press', 'Press hard on the wound', 'Treat', 3, 40, { crit: true, why: 'Pressure is the fastest way to slow bleeding. Do not lift it to look.' }),
      step('tq', 'Place the tourniquet', 'Treat', 3, 58, { crit: true, why: 'Blood is soaking through, so it must be cut off between the wound and the heart. Never on a joint.' }),
      step('tight', 'Turn the rod until bleeding stops', 'Treat', 3, 82, { crit: true, why: 'It will hurt a lot. Keep going until the bleeding stops completely.' }),
      step('lock', 'Lock the rod in the clip', 'Treat', 1, 88, { why: 'If the rod slips, the bleeding starts again.', done: 'Locked. It cannot unwind.' }),
      step('time', 'Write the time on the tag', 'Monitor', 1, 100, { why: 'Surgeons must know how long the leg has been without blood.', done: 'Time noted.' }),
      step('warm', 'Keep Sam warm', 'Monitor', 1, 114, { why: 'Cold blood does not clot well. Keep the tourniquet in sight.', done: 'Warm, with the tourniquet still visible.' }),
      step('report', 'Report to 911', 'Monitor', 1, 126, { why: 'The crew needs the injury, the treatment and the tourniquet time.', done: 'Clear handover.' })],
    build(w) {
      const k = GEAR.kitbag(), kx = -.42, kz = 1.42, KR = .95 + Math.PI; k.position.set(kx, 0, kz); k.rotation.y = KR; k.scale.setScalar(.92); w.g.add(k); blobShadow(w.g, kx, kz, .8, .7, .55); const at = (x, z, y = .036) => { const v = V(x, y, z).applyAxisAngle(V(0, 1, 0), KR); return [kx + v.x, v.y, kz + v.z]; };
      addItem(w, 'gloves', GEAR.gloves(), 'Gloves', at(-.17, -.04), [0, KR, 0], { r: .08, mid: .04, off: .04 }); addItem(w, 'gauze', GEAR.gauze(), 'Gauze pads', at(-.03, .08), [0, KR, 0], { r: .065, mid: .015, off: .022, contact: .034, hover: .09 }); addItem(w, 'tq', GEAR.tourniquet(), 'Tourniquet', at(.13, -.02, .058), [0, KR, 0], { r: .1, off: .06, hover: .14, contact: .1 }); addItem(w, 'marker', GEAR.marker(), 'Marker', at(-.0, -.1, .044), [0, KR, Math.PI / 2], { hold: 'rod', r: .05, hover: .1, contact: .064 }); addItem(w, 'blanket', GEAR.blanket(), 'Emergency blanket', at(.13, .1), [0, KR, 0], { r: .085, mid: .02, off: .035, hover: .12, contact: .06 });
      w.pt.wound(.67);
      const [c, x] = canvas(512); const im = x.createImageData(512, 512); for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) { const u = i / 256 - 1, v = j / 256 - 1, a = Math.atan2(v, u), r = Math.hypot(u, v), e = .74 + .13 * noise3(Math.cos(a) * 1.8 + 3, Math.sin(a) * 1.8, 1) + .05 * noise3(Math.cos(a) * 6, Math.sin(a) * 6, 4), q = (j * 512 + i) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = 255; im.data[q + 3] = 255 * sstep(e, e - .03, r); } x.putImageData(im, 0, 0);
      w.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a0206', roughness: .1, map: tex(c), transparent: true, depthWrite: false })); w.pool.position.set(-.06, .006, .62); w.pool.renderOrder = 2; w.pool.receiveShadow = true; w.g.add(w.pool);
      w.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: '#7a0308', roughness: .12 }), 90); w.drops.frustumCulled = false; for (let i = 0; i < 90; i++) w.drops.setMatrixAt(i, _m1.makeScale(0, 0, 0)); w.g.add(w.drops); w.dp = Array.from({ length: 90 }, () => ({ p: V(0, -9, 0), v: V(), r: 0 })); w.di = 0;
      w.hots.push({ id: 'stop', name: 'Emergency stop', r: .1, free: true, on: () => w.run, at: v => w.stop.getWorldPosition(v), act: S => { w.run = false; Snd.click(w.stop.getWorldPosition(V())); Snd.stop('saw', 1.6); S.complete('safe', 1); } },
        { id: 'rod', name: 'Windlass rod', r: .062, on: () => S?.mem.placed && !S.mem.locked, at: v => w.items.tq.obj.rod.getWorldPosition(v), act: (S, h) => S.def.rodOn(S, h), end: S => { S.mem.turning = null; S.mem.off = S.t; } },
        { id: 'clip', name: 'Clip', r: .034, on: () => S?.mem.placed && !S.mem.locked && S.mem.turn > 90, at: v => w.items.tq.obj.top.localToWorld(v.set(-.052, .0, .02)), act: S => S.def.lock(S) });
    },
    reset(w) {
      w.pt.set('hurt'); w.pt.worry = 1; w.pt.wound(.67); w.pt.pain = .75; w.pt.U.uBloodR.value = .07; w.pt.U.uPallor.value = .2; w.pt.breathRate = .5; w.pt.jaw = .07; w.run = App.view === 'sim'; w.stop.position.z = .045; Hand.gloves(false); w.pool.scale.setScalar(.22); w.dp.forEach(d => d.p.y = -9); w.rate = App.view === 'sim' ? 0 : .5; const t = w.items.tq.obj; t.ring.scale.set(1, 1, .5); t.top.position.set(0, 0, .052); t.rod.rotation.z = .9; t.drawTag(); w.items.gauze.obj.mats.color.set('#fbfaf5'); if (w.cover) { w.g.remove(w.cover); w.cover = null; } w.pt.onBreath = i => { if (i && App.view === 'sim' && S?.live && !w.pt.talking) Snd.breath(0, w.pt.at('mouth', V()), 1 / w.pt.breathRate); };
    },
    begin(S) { const wy = S.cert ? [.63, .67, .71][Math.floor(Math.random() * 3)] : .67, w = S.w; Object.assign(S.mem, { ml: 0, turn: 0, need: rnd(500, 700), pressT: 0, wy, bpm: 1.75 }); w.pt.wound(wy); Snd.loop('saw', .5, w.blade.getWorldPosition(V()), .9, 3.1); S.after(1, () => S.say('pt', 'My leg! I cannot stop it!')); },
    where: S => ({ safe: 1, call: -1, report: -1 })[S.next()?.id] ?? 2,
    zone: b => ({ head: 'Sam', chest: 'Chest', belly: 'Abdomen', hips: 'Hip', arm: 'Arm', wrist: 'Hand' })[b.zone] || (/thigh/.test(b.zone) ? (b.zone === 'thighR' ? 'Injured thigh' : 'Other thigh') : 'Lower leg'),
    idle: [['pt', 'There is so much blood.', S => !S.is('tight')], ['pt', 'Am I going to be okay?', S => S.is('call')], ['pt', 'I feel cold.', S => S.mem.ml > 180 && !S.is('warm')], ['hp', 'Stay with us, Sam!', S => S.is('call')], ['hp', 'Hurry, he is getting pale!', S => !S.is('tight') && S.mem.ml > 200]],
    danger(S) { if (S.w.run && !S.mem.dg) { S.mem.dg = 1; S.mistake('The saw is still running. Make the area safe first.', .15); } },
    touch(S, e) { if (e.person === S.w.hp) { if (S.is('tight') && S.is('lock') && !S.is('report')) this.report(S); else askCall(S, 'in the yellow vest', 'severe bleeding'); return; } this.danger(S); if (e.zone === 'head' || e.zone === 'chest') S.say('pt', S.is('tight') ? 'It hurts... but it stopped.' : 'Please... make it stop.'); },
    report(S) { S.say('call', 'The crew is close. What should I tell them?'); S.ask('911, on speaker', [{ t: `Deep cut in the right thigh. Tourniquet on at ${S.mem.at || hhmm(S)}, bleeding stopped. Awake, kept warm.`, f: () => { S.complete('report', S.is('time') ? 1 : .7); S.say('call', 'Got it. They are at the door.'); S.say('pt', 'Thank you.'); S.finish(true, 'The ambulance crew takes over. The bleeding is under control.'); } }, { t: 'Someone cut their leg pretty badly. Please hurry.', f: () => { S.complete('report', .3, [], 'Too vague. Say where, what you did, and the tourniquet time.'); S.finish(true, 'The ambulance crew takes over. The bleeding is under control.'); } }, { t: 'It stopped, so I am going to loosen the tourniquet now.', f: () => S.mistake('Never loosen a tourniquet. Only medical staff may remove it.', .25, true) }]); },
    grab(S, it) { this.danger(S); if (it.id === 'gloves') S.after(.35, () => { Hand.gloves(true); Snd.cloth(it.held?.pos); const h = it.held; if (h) { h.held = null; it.held = null; sendHome(it); } it.used = true; S.complete('gloves', 1); }); },
    useLabel: (S, it) => null, use(S, h) { const m = S.mem; if (m.placed && !m.locked && m.turn >= m.need) this.lock(S); else if (h?.held?.id === 'tq' && !h.isDesk) this.placeTq(S, h.held, h.pos); },
    drop(S, it, h) {
      const pt = S.w.pt, wp = pt.at('wound', V()), p = it.obj.getWorldPosition(V()); if (it.id === 'gauze' && p.distanceTo(wp) < .13) { pt.bones.thR.attach(it.obj); it.used = true; S.refresh(); return true; } if (h.isDesk) return false;
      if (it.id === 'tq') return this.placeTq(S, it, p); if (it.id === 'blanket' && p.distanceTo(pt.at('breast', V())) < .45) { this.warm(S, it); return true; } return false;
    },
    placeTq(S, it, p) {
      const pt = S.w.pt, m = S.mem, dl = pt.bones.thL.getWorldPosition(V()).lerp(pt.bones.shL.getWorldPosition(V()), .5).distanceTo(p), r = pt.toRest('thR', p), ax = pt.axis(r.y), dr = Math.hypot(r.x - ax[0], r.z - ax[2]); if (dl < .13 && dr > .15) { S.mistake('Wrong leg. The tourniquet goes on the injured leg.', .2, true); return false; } if (dr > .24 || r.y > .99 || r.y < .12) return false;
      const y = clamp(r.y, .3, .87), inch = (y - m.wy) * 39.37, t = clamp((.93 - y) / .43); if (it.held) it.held.held = null; it.held = null; it.used = true; const o = it.obj, L = pt.outline(y), f2 = Math.max(...[.03, .075, .12].map(q => pt.outline(Math.min(y + q, .9)).front)); pt.bones.thR.add(o); o.position.set(L.x - pt.J.thR[0], y - pt.J.thR[1], L.z - pt.J.thR[2]); o.quaternion.identity(); o.scale.setScalar(1); o.ring.scale.set((L.rx + .004) / .1, 1, (L.rz + .004) / .1); o.top.position.set(0, 0, L.rz + .004); o.tag.position.set(-.014, .077, Math.max(.012, f2 - L.front + .02)); o.tag.rotation.set(0, -.45, -Math.PI / 2); Snd.velcro(p); Object.assign(m, { placed: true, inch, y, turn: 0, wrong: inch < .7 || y < .56 });
      if (m.wrong) { S.mistake(inch < .7 ? 'Too low. It must sit above the wound, between the wound and the heart.' : 'Not on the knee. Move it higher.', .12); if (S.cert) S.after(2.5, () => m.wrong && S.say('hp', 'It is still bleeding!')); else S.after(1.4, () => { if (m.wrong) { m.placed = false; sendHome(it); S.refresh(); } }); return true; }
      pt.pain = 1; S.after(.3, () => S.say('pt', 'Ah! That is tight!')); const q = inch >= 1.8 && inch <= 3.4 ? 1 : inch <= 5 ? .7 : .5; S.complete('tq', q, [{ n: 'Distance above the wound', v: +inch.toFixed(1), u: 'in', lo: 2, hi: 3, max: 8 }], q === 1 ? `Placed ${inch.toFixed(1)} inches above the wound.` : `Placed ${inch.toFixed(1)} inches above the wound. The target is 2 to 3 inches.`); return true;
    },
    rodOn(S, h) { const m = S.mem, it = S.w.items.tq; if (m.wrong) { m.placed = false; m.wrong = false; it.used = false; grab(h, it); return; } if (m.turn >= m.need) { this.lock(S); return; } m.turning = h; m.pa = null; m.pq = h.obj.getWorldQuaternion(new THREE.Quaternion()); if (!m.t0) m.t0 = S.t; },
    lock(S) { const m = S.mem; if (m.locked || !m.placed) return; if (m.turn < m.need) { S.mistake('It is still bleeding. Keep turning before you lock the rod.', .05); return; } m.locked = true; m.turning = null; const o = S.w.items.tq.obj.rod; o.rotation.z = Math.round(o.rotation.z / Math.PI) * Math.PI; Snd.click(o.getWorldPosition(V())); S.w.pt.pain = .5; S.complete('lock', 1); },
    warm(S, it) { const w = S.w; if (it.held) it.held.held = null; it.held = null; it.used = true; it.obj.visible = false; w.g.attach(it.obj); w.cover = drape(w, [-.25, .65], [-.3, .3]); Snd.cloth(w.pt.at('breast', V())); Snd.noise(.7, 5600, .5, .05, 'highpass', 4400, .12); S.complete('warm', 1); },
    tick(S, dt) {
      const m = S.mem, w = S.w, pt = w.pt, wp = pt.at('wound', V()); let P = 0; const g = heldBy('gauze'), gi = w.items.gauze;
      if (g && g.isDesk && !M.down && S.is('press') && gi.obj.getWorldPosition(V()).distanceTo(wp) < .13) { drop(g); return; }
      if (g) { const d = g.isDesk ? (M.down && M.body && M.body.person === pt ? M.body.point.distanceTo(wp) : 9) : Math.max(0, gi.obj.getWorldPosition(V()).distanceTo(wp) - .012); P = g.isDesk ? (d < .1 ? 1 : 0) : clamp((.095 - d) / .055); if (P > .15) { this.danger(S); if (!S.is('gloves') && !m.ng) { m.ng = 1; S.mistake('Bare hands in blood. Put gloves on first.', .08); } m.first ??= S.t; m.pressT += dt * (P > .5 ? 1 : .4); m.pd = Math.min(m.pd ?? 9, d); g.buzz(P * .25, 12); gi.obj.mats.color.lerp(new THREE.Color('#8f0a10'), dt * .25); if (!S.cert && !S.is('press')) { const n = Math.floor(m.pressT); if (n !== m.pn && n > 0 && n < 5) { m.pn = n; hud.caption('', `Keep pressing: ${n}`, 1100); if (n === 2) Voice.say('coach', 'Keep pressing:'); } } if (m.pressT >= 5 && !S.is('press')) { S.complete('press', .55 + (m.pd < .05 ? .3 : .15) + (m.first < (S.cert ? 40 : 80) ? .15 : .05), [{ n: 'Time until first pressure', v: Math.round(m.first), u: 's', lo: 0, hi: S.cert ? 40 : 80, max: 120 }, { n: 'Distance from the wound', v: +(m.pd * 100).toFixed(1), u: 'cm', lo: 0, hi: 5, max: 12 }], 'Good pressure. It slows, but blood soaks through.'); S.after(.8, () => S.say('hp', 'It is soaking right through!')); } } }
      else if (gi.used) P = .35;
      if (m.turning) {
        const h = m.turning, ax = V(0, 0, 1).transformDirection(w.items.tq.obj.top.matrixWorld); let da = 0; if (h.isDesk) { const c = w.items.tq.obj.rod.getWorldPosition(V()).project(cam), b = el.getBoundingClientRect(), a = Math.atan2((M.y - c.y) * b.height, (M.x - c.x) * b.width), rr = Math.hypot((M.y - c.y) * b.height, (M.x - c.x) * b.width); if (m.pa !== null && rr > 12) { da = a - m.pa; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; } m.pa = a; } else { const q = h.obj.getWorldQuaternion(new THREE.Quaternion()), d = q.clone().multiply(m.pq.clone().invert()); da = 2 * Math.atan2(V(d.x, d.y, d.z).dot(ax), d.w); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; m.pq = q; }
        const dg = clamp(da * 57.3, -40, 40); if (!m.sg && Math.abs(m.acc = (m.acc || 0) + dg) > 12) m.sg = Math.sign(m.acc); const ad = dg * (m.sg || 1); if (m.sg) { const o = Math.floor(m.turn / 45); m.turn = clamp(m.turn + ad * (m.turn > m.need ? .25 : 1), 0, m.need + 200); w.items.tq.obj.rod.rotation.z = .9 + m.turn / 57.3 * m.sg; if (Math.floor(m.turn / 45) !== o) { Snd.tick(w.items.tq.obj.rod.getWorldPosition(V())); h.buzz(.3 + m.turn / m.need * .6, 25); } }
        if (m.turn >= m.need && !S.is('tight')) { S.complete('tight', 1, [{ n: 'Rod turns', v: +(m.turn / 360).toFixed(1), u: 'turns', lo: +(m.need / 360).toFixed(1), hi: null, max: 4 }, { n: 'Blood lost', v: Math.round(m.ml), u: 'mL', lo: 0, hi: 750, max: 1500 }], 'The bleeding has stopped. Now lock the rod.'); pt.kick(-.5); }
      } else if (m.placed && !m.locked && m.turn > 0 && S.t - (m.off || 0) > (S.cert ? 2.2 : 8)) { m.turn = Math.max(0, m.turn - dt * 160); w.items.tq.obj.rod.rotation.z = .9 + m.turn / 57.3 * (m.sg || 1); }
      const tq = m.placed && !m.wrong ? clamp(m.turn / m.need) : 0, flow = (1 - .62 * P) * (1 - tq); w.rate = flow; m.ml += dt * flow * (S.cert ? 8.4 : 2.6); if (!S.cert) m.ml = Math.min(m.ml, 1100);
      const L = m.ml / 1500; pt.U.uPallor.value = clamp(.2 + L * .9); pt.U.uBloodR.value = .06 + Math.sqrt(L) * .1; pt.breathRate = .45 + L * .35; pt.eyesClosed = clamp((L - .65) * 2.4, 0, 1); w.pool.scale.setScalar(.22 + Math.sqrt(L) * 1.05);
      if (m.ml >= 1500) { S.finish(false, 'Sam lost too much blood. Press and tighten sooner.'); return; }
      const tg = S.w.items.tq.obj.tag, mk1 = heldBy('marker'); if (mk1 && m.placed && !S.is('time')) { const tp = tg.getWorldPosition(V()), d = mk1.isDesk ? (M.down ? (mouseRay(), ray.ray.distanceToPoint(tp)) : 9) : mk1.held.obj.localToWorld(V(0, -.066, 0)).distanceTo(tp); if (d < .045) { m.at = hhmm(S); { const o = w.items.tq.obj, s = m.at; for (let i = 1; i <= s.length; i++) S.after(i * .13, () => o.drawTag(s.slice(0, i))); } Snd.pen(tp); S.complete('time', 1); drop(mk1); return; } }
      const t = heldBy('tq'); if (t && t.isDesk && M.down && M.body?.person === pt && /thigh|shin|hips/.test(M.body.zone)) { M.down = false; if (!this.placeTq(S, t.held, M.body.point) && t.held) { /* stays in the hand */ } }
      const bl = heldBy('blanket'); if (bl && bl.isDesk && M.down && M.body?.person === pt && /chest|belly|arm|wrist|hips/.test(M.body.zone)) this.warm(S, bl.held);
    },
    always(w, dt, t) {
      w.bladeDisc.rotation.z -= dt * (w.bs = lerp(w.bs || 0, w.run ? 42 : 0, 1 - Math.exp(-dt * 1.6))); w.stop.position.z = w.run ? .045 : .034;
      const pulse = Math.pow(Math.max(0, Math.sin(t * 5.4)), 3), wp = w.pt.at('wound', _v3), n = w.rate > .04 && Math.random() < pulse * w.rate * 1.5 ? 2 : 0; for (let i = 0; i < n; i++) { const d = w.dp[w.di = (w.di + 1) % 90]; d.p.copy(wp); d.v.set(rnd(-.75, -.2), rnd(.5, 1.25) * (.4 + w.rate * .6), rnd(-.25, .3)); d.r = rnd(.0022, .0052); }
      w.dp.forEach((d, i) => { if (d.p.y > 0) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); } const s = d.p.y > 0 ? d.r : 0; _m1.compose(d.p, _q1.identity(), _v2.set(s, s * 1.5, s)); w.drops.setMatrixAt(i, _m1); }); w.drops.instanceMatrix.needsUpdate = true;
    },
    extra: S => [['Blood lost', Math.round(S.mem.ml) + ' mL']],
    mark(S) {
      const n = S.next()?.id, w = S.w, pt = w.pt, P = V(), I = w.items, o = id => ({ p: I[id].obj.getWorldPosition(P).add(V(0, I[id].mid || 0, 0)), s: 1.3 }); if (n === 'safe') return { p: w.stop.getWorldPosition(P), s: 1.1 }; if (n === 'gloves') return o('gloves'); if (n === 'call' || n === 'report') return { p: w.hp.at('face', P), s: 2 };
      if (n === 'press') return heldBy('gauze') ? { p: pt.at('wound', P), s: 1.2, dir: pt.dir('wound', V()).negate() } : o('gauze'); if (n === 'tq') { if (!heldBy('tq')) return m1(S) ? null : o('tq'); const a = pt.anchors.wound, b = [...a[1]]; b[1] += .0635; pt.anchors._t = ['thR', pt.skin(pt.axis(b[1]), [-.25, 0, 1], .25), [0, 0, 1]]; return { p: pt.at('_t', P), s: 1.2, dir: pt.dir('_t', V()).negate() }; } if (n === 'tight') return { p: I.tq.obj.rod.getWorldPosition(P), s: 1.5 }; if (n === 'lock') return { p: I.tq.obj.top.localToWorld(P.set(-.052, 0, .02)), s: .6 };
      if (n === 'time') return heldBy('marker') ? { p: I.tq.obj.tag.getWorldPosition(P), s: .7 } : o('marker'); if (n === 'warm') return heldBy('blanket') ? { p: pt.at('breast', P), s: 2 } : o('blanket');
    }
  }
};
const m1 = S => S.mem.placed;
/* lay a foil blanket over the body: drop a grid onto the body shapes, then smooth it */
function drape(w, [z0, z1], [xa, xb]) {
  const N = 44, H = new Float32Array(N * N), ox = w.pt.obj.position.x, oz = w.pt.obj.position.z, W2 = .98, px = i => ox - W2 / 2 + i / (N - 1) * W2, pz = j => oz - .56 + j / (N - 1) * .62;
  H.fill(.012); { const m = w.pt.bodyMesh, v = V(), n = m.geometry.attributes.position.count, R2 = .045, sx = (N - 1) / W2, sz = (N - 1) / .62; m.skeleton.update(); for (let q = 0; q < n; q++) { m.getVertexPosition(q, v).applyMatrix4(m.matrixWorld); const a = (v.x - px(0)) * sx, b = (v.z - pz(0)) * sz, ra = R2 * sx, rb = R2 * sz; for (let j = Math.max(0, Math.ceil(b - rb)); j <= Math.min(N - 1, b + rb); j++) for (let i = Math.max(0, Math.ceil(a - ra)); i <= Math.min(N - 1, a + ra); i++) { const dx = (i - a) / sx, dz = (j - b) / sz, d = dx * dx + dz * dz; if (d < R2 * R2) H[j * N + i] = Math.max(H[j * N + i], v.y + .014 - d * 6); } } }
  for (let k = 0; k < 7; k++) { const Q = H.slice(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N) { s += Q[y * N + x]; c++; } } H[j * N + i] = Math.max(Q[j * N + i], s / c); } }
  const g = new THREE.PlaneGeometry(1, 1, N - 1, N - 1), P = g.attributes.position; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) P.setXYZ(j * N + i, px(i) + .006 * noise3(i * .6, j * .6, 2), H[j * N + i] + .006 * noise3(i * .45, j * .45, 7), pz(j)); for (let i = 0, I = g.index.array; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); { const q = g.attributes.normal; if (q.getY(Math.floor(N * N / 2)) < 0) { for (let i = 0, I = g.index.array; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); } }
  return mk(g, surfMat(SURF.foil(), [2.4, 1.6], { color: '#e6b95c', metalness: .92, roughness: 1, side: THREE.DoubleSide }), 0, 0, 0, w.g);
}
