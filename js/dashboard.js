'use strict';
/* Saved runs and the performance dashboard. */
const Store = {
  key: 'before-the-siren.runs.v1', mem: null,
  all() { if (this.mem) return this.mem; try { this.mem = JSON.parse(localStorage.getItem(this.key)) || []; } catch { this.mem = []; } return this.mem; },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.mem.slice(-200))); } catch { /* storage blocked: runs last until the page closes */ } },
  add(r) { this.all().push(r); this.save(); }, clear() { this.mem = []; this.save(); }
};
const h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const k in a) k === 'class' ? e.className = a[k] : k.startsWith('on') ? e[k] = a[k] : k === 'style' ? e.style.cssText = a[k] : e.setAttribute(k, a[k]); e.append(...c.flat().filter(x => x !== null && x !== undefined)); return e; };
const NS = 'http://www.w3.org/2000/svg', sv = (t, a, ...c) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); e.append(...c); return e; };
const ICON = { good: ['--good', 'M4 8.5l3 3 5.5-6.5'], warn: ['--warning', 'M8 4v5M8 11.6v.6'], bad: ['--critical', 'M5 5l6 6M11 5l-6 6'] };
const stat = (k, t) => h('span', { class: 'st' }, sv('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, sv('circle', { cx: 8, cy: 8, r: 8, fill: `var(${ICON[k][0]})` }), sv('path', { d: ICON[k][1], stroke: k === 'warn' ? '#1f1400' : '#fff', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' })), t);
const when = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const MODE = { training: 'Training', cert: 'Certification' }, SKILL = { Assess: 'Assess and stay safe', Call: 'Call for help', Treat: 'Hands-on treatment', Monitor: 'Monitor and hand over' };

/* clearly marked example runs, shown only until the first real run */
function exampleRuns() {
  const plan = [['ana', 'training', .62, 1.9], ['choke', 'training', .7, 1.5], ['ana', 'training', .8, 1.2], ['bleed', 'training', .72, 1.5], ['ana', 'cert', .74, 1.45], ['choke', 'cert', .86, 1.1], ['bleed', 'training', .88, 1.05], ['ana', 'cert', .93, .95], ['bleed', 'cert', .84, 1.12]];
  return plan.map(([scen, mode, q, f], i) => {
    let t = 0; const c = mode === 'cert', k = c ? 1 : 2, steps = SCEN[scen].steps.filter(s => !/2$/.test(s.id)).map((s, j) => { const T = s.target * k, v = ((i * 7 + j * 13) % 9 - 4) / 40; t = Math.max(t + 2, s.target * f * (1 + v)); const r = clamp(1 - (t - T) / (T * 1.5)); return { id: s.id, label: s.label, skill: s.skill, crit: !!s.crit, target: T, t: +t.toFixed(1), q: +clamp(q + v * 1.6).toFixed(2), r: +r.toFixed(2), m: [], note: '', w: s.w }; });
    const M = { inject: [{ n: 'Hold time', v: 3.6, u: 's', lo: 3, hi: null, max: 8 }, { n: 'Distance from mid outer thigh', v: 3.1, u: 'cm', lo: 0, hi: 5, max: 20 }], tq: [{ n: 'Distance above the wound', v: 3.6, u: 'in', lo: 2, hi: 3, max: 8 }], press: [{ n: 'Time until first pressure', v: 34, u: 's', lo: 0, hi: 40, max: 120 }], tight: [{ n: 'Rod turns', v: 1.8, u: 'turns', lo: 1.7, hi: null, max: 4 }, { n: 'Blood lost', v: 610, u: 'mL', lo: 0, hi: 750, max: 1500 }], blows: [{ n: 'Distance from between shoulder blades', v: 5.2, u: 'cm', lo: 0, hi: 7, max: 24 }, { n: 'Strike speed', v: 2.6, u: 'm/s', lo: 1.8, hi: null, max: 5 }], thrusts: [{ n: 'Distance from spot above navel', v: 7.4, u: 'cm', lo: 0, hi: 6, max: 20 }] };
    steps.forEach(s => s.m = M[s.id] || []); const W = steps.reduce((a, s) => a + s.w, 0), av = g => steps.reduce((a, s) => a + s.w * g(s), 0) / W, tech = Math.round(av(s => s.q) * 100), resp = Math.round(av(s => s.r) * 100), errs = i % 3 ? [] : [{ t: 14, text: 'Nobody moved. Speak to one person and give one clear job.', crit: false }], safe = errs.length ? 94 : 100, score = Math.round(tech * .55 + resp * .3 + safe * .15);
    return { v: 1, sample: true, when: Date.now() - (plan.length - i) * 86400000 * .8, scen, mode, input: 'VR', dur: t, ok: true, line: '', score, tech, resp, safe, pass: c && score >= PASS, steps, errs, extra: [] };
  });
}

const Dash = {
  sel: null, scen: 'all', mode: 'all',
  runs() { const r = Store.all(); this.sample = !r.length; return this.sample ? (this.ex ||= exampleRuns()) : r; },
  open(rec) { const r = this.runs(); this.sel = rec && r.includes(rec) ? rec : r[r.length - 1]; this.draw(); },
  draw() {
    const all = this.runs(); if (!all.includes(this.sel)) this.sel = all[all.length - 1]; const r = this.sel, D = SCEN[r.scen], root = $('#dash'), y = scrollY;
    const head = r.mode === 'cert' ? (r.pass ? 'Certified' : r.ok ? 'Not certified yet' : 'The patient collapsed') : r.ok ? 'Training complete' : 'Training stopped early';
    const prev = all.filter(q => q.scen === r.scen && q.when < r.when).pop(), dl = prev && r.score - prev.score;
    const why = r.mode !== 'cert' || r.pass ? '' : !r.ok ? '' : r.miss ? 'A critical step was missed.' : r.bad ? 'A dangerous mistake was made.' : `The pass mark is ${PASS}.`;
    root.replaceChildren(...[this.sample ? h('div', { class: 'sample' }, h('div', { class: 'wrap' }, 'Example results. Your own replace them after your first run.')) : null,
      h('div', { class: 'top' }, h('div', { class: 'wrap' }, h('div', { class: 'row' }, h('h1', {}, 'Performance dashboard'), h('div', { class: 'acts', style: 'margin:0' }, h('button', { type: 'button', class: 'main', onclick: () => App.start(r.scen, r.mode) }, 'Try this one again'), h('button', { type: 'button', onclick: () => App.home() }, 'Back to start'))),
        h('div', { class: 'verdict' }, h('div', { class: 'big', 'aria-label': `Score ${r.score} out of 100` }, r.score), h('div', {}, h('h2', {}, head), h('p', {}, `${D.name}, ${MODE[r.mode].toLowerCase()}, ${fmtT(r.dur)} minutes, ${r.input === 'VR' ? 'VR headset' + (r.fps ? ` at ${r.fps} frames per second` : '') : 'on screen'}. ${r.line || ''} ${why}`), h('p', { style: 'margin-top:8px;font-weight:700' }, dl === undefined ? 'First run of this emergency.' : dl === 0 ? 'Same score as last time.' : `${Math.abs(dl)} points ${dl > 0 ? 'better' : 'lower'} than last time.`)),
          h('div', { class: 'trio' }, ...[['Technique', r.tech], ['Response time', r.resp], ['Safety', r.safe]].map(([n, v]) => h('div', {}, n, h('span', {}, v), h('i', {}, h('i', { style: `width:${v}%` })))))))),
      h('div', { class: 'wrap' }, this.run(r), this.progress(all), this.table(all))].filter(Boolean)); this.line(); scrollTo(0, y);
  },
  run(r) {
    const mx = Math.max(...r.steps.map(s => Math.max(s.target * 1.1, s.t || 0))) * 1.04, M = r.steps.flatMap(s => s.m.map(m => ({ ...m, s: s.label })));
    const weak = r.steps.map(s => ({ s, k: s.t === null ? 2 + (s.crit ? 1 : 0) : (1 - s.q) + (1 - s.r) * .7 })).filter(q => q.k > .22).sort((a, b) => b.k - a.k).slice(0, 3);
    const tip = s => s.t === null ? 'Missed. ' + (SCEN[r.scen].steps.find(q => q.id === s.id)?.why || '') : s.q < .8 && s.note ? s.note : s.q < .8 && (1 - s.q) >= (1 - s.r) ? 'Work on the technique: ' + (SCEN[r.scen].steps.find(q => q.id === s.id)?.why || '') : `Took until ${Math.round(s.t)} s. The target is ${Math.round(s.target)} s.`;
    return h('section', { class: 'sec' }, h('div', { class: 'two' },
      h('div', {}, h('h2', {}, 'Response time, step by step'), h('p', { class: 'sub' }, 'The shaded part is the target. The dot is when you finished the step.'),
        r.steps.map(s => { const late = s.t !== null && s.t > s.target; return h('div', { class: 'tl' }, h('span', {}, s.label, s.crit ? h('small', {}, 'Critical') : ''), h('div', { class: 'trk', title: `Target ${Math.round(s.target)} s` + (s.t !== null ? `, done at ${s.t} s` : ', missed') }, h('b', { style: `left:0;width:${s.target / mx * 100}%` }), s.t !== null ? h('em', { style: `left:${s.t / mx * 100}%` }) : ''), s.t === null ? stat('bad', 'Missed') : stat(late ? 'warn' : 'good', late ? `${Math.round(s.t)} s, ${Math.max(1, Math.round(s.t - s.target))} s late` : `${Math.round(s.t)} s`)); })),
      h('div', {}, h('h2', {}, 'Technique, measured'), h('p', { class: 'sub' }, M.length ? 'The shaded part is the correct range. The dot is what you did.' : 'No hands-on skill was measured in this run.'),
        M.map(m => { const lo = m.lo || 0, hi = m.hi ?? m.max, ok = m.v >= lo - .05 && m.v <= hi + .05; return h('div', { class: 'tl' }, h('span', {}, m.n, h('small', {}, m.s)), h('div', { class: 'trk', title: `${m.v} ${m.u}` }, h('b', { style: `left:${lo / m.max * 100}%;width:${(hi - lo) / m.max * 100}%` }), h('em', { style: `left:${clamp(m.v / m.max, .02, .98) * 100}%` })), stat(ok ? 'good' : 'warn', `${m.v} ${m.u}`)); }),
        h('h3', { style: 'margin-top:30px' }, 'Practise next'), weak.length ? h('ul', { class: 'list' }, weak.map(q => h('li', {}, h('b', {}, q.s.label), tip(q.s)))) : h('p', {}, 'Every step was on time and accurate.'),
        h('h3', { style: 'margin-top:26px' }, 'Mistakes'), r.errs.length ? h('ul', { class: 'list' }, r.errs.map(e => h('li', {}, h('b', {}, `${fmtT(e.t)}${e.crit ? ', dangerous' : ''}`), e.text))) : h('p', {}, 'None.'))));
  },
  pickd(all) { return all.filter(r => (this.scen === 'all' || r.scen === this.scen) && (this.mode === 'all' || r.mode === this.mode)); },
  progress(all) {
    const f = this.pickd(all), opt = (k, o) => { const s = h('select', { id: 'f-' + k, onchange: e => { this[k] = e.target.value; this.draw(); $('#f-' + k).focus(); } }, Object.entries(o).map(([v, t]) => h('option', { value: v }, t))); s.value = this[k]; return s; };
    const sk = Object.keys(SKILL).map(k => { const s = f.flatMap(r => r.steps.filter(q => q.skill === k)); return s.length ? [k, Math.round(s.reduce((a, q) => a + q.q, 0) / s.length * 100), Math.round(s.reduce((a, q) => a + q.r, 0) / s.length * 100)] : null; }).filter(Boolean), hb = v => h('div', { class: 'hb' }, h('i', { style: `width:${v}%`, title: v + ' out of 100' }), h('span', {}, v));
    return h('section', { class: 'sec' }, h('h2', {}, 'Certification'), h('p', { class: 'sub' }, `Pass one Certification run in each emergency: ${PASS} points or more, no critical step missed, no dangerous mistake.`),
      h('div', { class: 'certs' }, Object.keys(SCEN).map(k => { const c = all.filter(r => r.scen === k && r.mode === 'cert'), p = c.filter(r => r.pass).pop(), b = c.length ? Math.max(...c.map(r => r.score)) : null; return h('div', {}, h('b', {}, SCEN[k].name), p ? stat('good', 'Certified') : stat('warn', 'Not yet'), h('p', {}, p ? `${p.score} points on ${new Date(p.when).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}` : b !== null ? `Best score so far: ${b}` : 'No Certification run yet')); })),
      h('h2', { style: 'margin-top:40px' }, 'Progress'), h('div', { class: 'filters' }, h('label', { for: 'f-scen' }, 'Emergency', opt('scen', { all: 'All emergencies', ...Object.fromEntries(Object.entries(SCEN).map(([k, d]) => [k, d.name])) })), h('label', { for: 'f-mode' }, 'Mode', opt('mode', { all: 'Both modes', ...MODE }))),
      f.length ? h('div', { class: 'two' }, h('div', {}, h('h3', {}, 'Score over time'), this.mode === 'all' ? h('div', { class: 'legend' }, h('span', {}, h('i', { style: 'background:var(--series-1)' }), 'Training'), h('span', {}, h('i', { style: 'background:var(--series-2)' }), 'Certification')) : '', h('div', { class: 'chart', id: 'line' })),
        h('div', {}, h('h3', {}, 'Average by skill'), h('div', { class: 'skill' }, h('b', {}), h('b', {}, 'Technique'), h('b', {}, 'Response time'), sk.flatMap(([k, a, b]) => [h('span', {}, SKILL[k]), hb(a), hb(b)])))) : h('p', {}, 'No runs match these filters.'));
  },
  line() {
    const box = $('#line'); if (!box) return; const f = this.pickd(this.runs()), svg = sv('svg', { role: 'img', 'aria-label': 'Score of each run in order. The same numbers are in the table below.', tabindex: 0 }), pop = h('div', { class: 'pop', hidden: '' }); box.append(svg, pop); let at = -1, X, Y, xl;
    const draw = () => {
      const w = svg.clientWidth || 500, H = 270, L = 34, B = 30, T = 14, Rr = 14; X = i => L + 12 + (w - L - Rr - 24) * (f.length > 1 ? i / (f.length - 1) : .5); Y = v => T + (H - T - B) * (1 - v / 100); svg.replaceChildren();
      for (const v of [0, 25, 50, 75, 100]) svg.append(sv('line', { x1: L, x2: w - Rr, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' }), sv('text', { x: L - 8, y: Y(v) + 5, 'text-anchor': 'end', 'font-size': 13, fill: 'var(--text-secondary)' }, v));
      svg.append(sv('line', { x1: L, x2: w - Rr, y1: Y(PASS), y2: Y(PASS), stroke: 'var(--text-secondary)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }), sv('text', { x: L + 6, y: Y(PASS) - 6, 'font-size': 13, 'font-weight': 600, fill: 'var(--text-secondary)' }, `Pass ${PASS}`), sv('text', { x: X(0), y: H - 8, 'font-size': 13, 'text-anchor': f.length > 1 ? 'start' : 'middle', fill: 'var(--text-secondary)' }, f.length > 1 ? 'First run' : 'Only run so far')); if (f.length > 1) svg.append(sv('text', { x: X(f.length - 1), y: H - 8, 'font-size': 13, 'text-anchor': 'end', fill: 'var(--text-secondary)' }, 'Latest'));
      xl = sv('line', { y1: T, y2: H - B, stroke: 'var(--text-secondary)', visibility: 'hidden' }); svg.append(xl);
      for (const [m, c] of [['training', 'var(--series-1)'], ['cert', 'var(--series-2)']]) { const p = f.map((r, i) => [i, r]).filter(q => q[1].mode === m); if (!p.length) continue; svg.append(sv('path', { d: p.map(([i, r], j) => `${j ? 'L' : 'M'}${X(i)},${Y(r.score)}`).join(''), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })); p.forEach(([i, r]) => svg.append(sv('circle', { cx: X(i), cy: Y(r.score), r: 5, fill: c, stroke: 'var(--surface-1)', 'stroke-width': 2 }))); }
      if (at >= 0) show(at);
    };
    const show = i => { at = clamp(i, 0, f.length - 1); const r = f[at]; xl.setAttribute('x1', X(at)); xl.setAttribute('x2', X(at)); xl.setAttribute('visibility', 'visible'); pop.hidden = false; pop.replaceChildren(h('b', {}, r.score), ` ${MODE[r.mode]}`, h('br'), SCEN[r.scen].name, h('br'), when(r.when)); const w = svg.clientWidth, px = X(at) > w / 2 ? X(at) - pop.offsetWidth - 12 : X(at) + 12; pop.style.transform = `translate(${px}px,${Y(35)}px)`; }, hide = () => { at = -1; pop.hidden = true; xl?.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', e => { const x = e.clientX - svg.getBoundingClientRect().left; let b = 0; f.forEach((_, i) => { if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i; }); show(b); }); svg.addEventListener('pointerleave', hide); svg.addEventListener('focus', () => show(f.length - 1)); svg.addEventListener('blur', hide); svg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); else if (e.key === 'ArrowRight') show(at + 1); });
    const ro = new ResizeObserver(draw); ro.observe(svg); draw();
  },
  csv(rs) { const q = v => `"${String(v).replace(/"/g, '""')}"`; return [['Date', 'Emergency', 'Mode', 'Device', 'Score', 'Technique', 'Response', 'Safety', 'Seconds', 'Result', 'Mistakes'], ...rs.map(r => [new Date(r.when).toLocaleString(), SCEN[r.scen].name, MODE[r.mode], r.input, r.score, r.tech, r.resp, r.safe, Math.round(r.dur), this.res(r), r.errs.length])].map(l => l.map(q).join(',')).join('\n'); },
  res: r => r.mode === 'cert' ? (r.pass ? 'Certified' : 'Not passed') : r.ok ? 'Completed' : 'Not completed',
  table(all) {
    const f = this.pickd(all).slice().reverse(), msg = h('span', { role: 'status' }), sure = h('button', { type: 'button', onclick: e => { if (e.target.dataset.s) { Store.clear(); this.sel = null; this.draw(); } else { e.target.dataset.s = 1; e.target.textContent = 'Delete all runs? Press again'; } } }, 'Delete my runs');
    return h('section', { class: 'sec', style: 'border:0' }, h('h2', {}, 'All runs'), h('p', { class: 'sub' }, 'Runs are saved in this browser only. Pick one to see its details at the top.'), h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ['Run', 'Emergency', 'Mode', 'Score', 'Technique', 'Response', 'Safety', 'Time', 'Result'].map(t => h('th', { scope: 'col' }, t)))), h('tbody', {}, f.map(r => h('tr', { 'aria-current': r === this.sel }, h('td', {}, h('button', { type: 'button', onclick: () => { this.sel = r; this.draw(); scrollTo(0, 0); } }, when(r.when))), [SCEN[r.scen].name, MODE[r.mode], r.score, r.tech, r.resp, r.safe, fmtT(r.dur), this.res(r)].map(v => h('td', {}, v))))))),
      h('div', { class: 'acts' }, h('button', { type: 'button', onclick: () => navigator.clipboard.writeText(this.csv(f)).then(() => msg.textContent = 'Copied. Paste it into a spreadsheet.', () => msg.textContent = 'Copying is blocked here.') }, 'Copy table'), window.top === window ? h('button', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([this.csv(f)], { type: 'text/csv' })), download: 'first-aid-runs.csv' }); a.click(); } }, 'Download as CSV') : '', this.sample ? '' : sure, msg));
  }
};
