{
const $ = i => document.getElementById(i), KEY = 'coach-v1', now = () => Date.now();
const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
// ---- state. sessions: {id: {id, day, at, u, ex: {exId: [[weight, reps], ...]}, del}}
let S = { sess: {}, plates: [8, 8, 8], level: 'easy', su: 0, day: null, ex: 0, inp: {}, snd: true, rest: null };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
if (S.v !== 2) { S.plates = [8, 8, 8]; S.inp = {}; S.v = 2; } // v2: real plate count replaced the estimate
if (!S.flow) { S.ex = 0; S.flow = 1; } // sessions now start with a warm-up, so saved positions restart
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const live = () => Object.values(S.sess).filter(s => !s.del).sort((a, b) => b.at - a.at);
if (!DAYS.some(d => d.id === S.day)) S.day = 'd1';
const main = s => Object.entries(s.ex).filter(([k]) => EX[k] && !EX[k].kind).reduce((a, [, l]) => a + l.length, 0); // working sets only
{ if (S.seen !== dayKey(now())) S.ex = 0; const l = live().find(main); if (l && dayKey(l.at) !== dayKey(now()) && S.seen !== dayKey(now())) { S.day = DAYS[(DAYS.findIndex(d => d.id === l.day) + 1) % 4].id; S.ex = 0; } S.seen = dayKey(now()); }
const day = () => DAYS.find(d => d.id === S.day), row = () => day().plan[S.ex] || day().plan[S.ex = 0], id = () => row()[0], E = () => EX[id()];
const nSets = r => EX[r[0]].kind ? r[1] : S.level === 'easy' ? Math.max(2, r[1] - 1) : r[1];
const today = () => live().find(s => s.day === S.day && dayKey(s.at) === dayKey(now()));
const done = x => today()?.ex[x] || [];

// ---- plates: which weights can be built, and how
const PW = [1.25, 1.5, 2];
// Both dumbbell rods are always loadable at once (4 ends), and the bar is made of the same two rods.
function options(gear) {
  if (gear === 'red') return [{ w: 2 }, { w: 3 }];
  if (gear === 'roll') return [1.25, 1.5, 2, 2.5, 2.75, 3, 3.25, 3.5, 4].map(w => ({ w }));
  if (gear === 'body') return [{ w: 0 }];
  const mul = gear === 'ez' ? 4 : 2, m = {}, c = S.plates.map(n => Math.floor((+n || 0) / 4));
  for (let a = 0; a <= c[0]; a++) for (let b = 0; b <= c[1]; b++) for (let d = 0; d <= c[2]; d++) { const k = a + b + d; if (k && k <= 4) { const w = (a * 1.25 + b * 1.5 + d * 2) * mul; (m[w] ||= { w, all: [] }).all.push([a, b, d]); } }
  const o = Object.values(m).sort((x, y) => x.w - y.w); return o.length ? o : [{ w: 0, all: [[0, 0, 0]] }];
}
const near = (g, w) => options(g).reduce((a, b) => Math.abs(b.w - w) < Math.abs(a.w - w) ? b : a);
const prevLog = x => live().find(s => s !== today() && s.ex[x]?.length);
function advice(x, r) { // double progression
  const p = prevLog(x); if (!p) return null; const l = p.ex[x], w = Math.max(...l.map(a => a[0])), o = options(EX[x].gear), up = o.find(q => q.w > w);
  const top = l.length >= nSets(r) && l.every(a => a[1] >= r[3] && a[0] === w); return { l, w: top && up ? up.w : w, top, up };
}
function input(r = row()) {
  const x = r[0], g = EX[x].gear, k = S.day + x; let v = S.inp[k];
  if (!v || v.d !== dayKey(now())) { const a = advice(x, r); v = S.inp[k] = { w: a ? a.w : EX[x].w, r: r[2], d: dayKey(now()) }; }
  v.w = near(g, v.w).w; return v;
}
// ---- changeovers: pick plate combinations for the whole day so that the fewest plates move between exercises
const sum = a => a.reduce((x, y) => x + y, 0), moves = (a, b) => a ? sum(a.map((n, i) => Math.abs(n - b[i]))) : 0;
function setups() {
  const P = day().plan.map(r => { const l = done(r[0]), g = EX[r[0]].gear; return { g, w: l.length >= nSets(r) ? l[l.length - 1][0] : input(r).w }; });
  let best = { cost: Infinity };
  const walk = (i, rods, bar, cost, path) => {
    if (cost >= best.cost) return; if (i === P.length) { best = { cost, path }; return; }
    const { g, w } = P[i], from = { rods, bar };
    if (!['db', 'one', 'ez'].includes(g)) return walk(i + 1, rods, bar, cost, [...path, { g, w, from, to: from }]);
    near(g, w).all.forEach(c => { const to = { rods: g === 'one' ? [c, rods[1]] : [c, c], bar: g === 'ez' };
      const k = to.rods.reduce((a, n, q) => a + (n ? moves(rods[q], n) + (rods[q] ? 0 : sum(n) * .01) : 0), 0) + (bar !== null && bar !== to.bar ? 20 : 0);
      walk(i + 1, to.rods, to.bar, cost + k, [...path, { g, w, c, from, to }]); });
  };
  walk(0, [null, null], null, 0, []); return best.path;
}
const plist = c => c.map((n, i) => n ? `${n === 1 ? 'צלחת' : n + ' צלחות'} ${PW[i]}` : '').filter(Boolean).join(' + ');
const delta = (a, b) => { const d = b.map((n, i) => n - a[i]), off = plist(d.map(n => Math.max(0, -n))), on = plist(d.map(n => Math.max(0, n))); return [off && `להוריד ${off}`, on && `להוסיף ${on}`].filter(Boolean).join(', '); };
function change(path, i) { // what to do before exercise i: kind = prep | none | plates | bar
  const p = path[i]; if (p.g === 'red') return { kind: 'none', t: 'בלי הרכבה', d: 'לוקחים את המשקולות האדומות.' }; if (p.g === 'body') return { kind: 'none', t: 'בלי הרכבה', d: 'רק משקל גוף.' };
  if (p.g === 'roll') return { kind: 'none', t: 'בלי הרכבה', d: `תולים על הקרבינר ${p.w} ק"ג מהצלחות שנשארו פנויות.` };
  const { from, to } = p, end = `על כל קצה: ${plist(p.c)} ק"ג.`;
  if (from.bar === null) { // first loaded exercise: also prepare the second dumbbell for later
    const later = path.slice(i).find(q => q.c && q.to.rods[1]), c2 = later?.to.rods[1];
    if (p.g === 'one' && c2) return { kind: 'prep', t: 'להכין לפני האימון', d: String(c2) === String(p.c) ? `שתי משקולות זהות, ${end}` : `משקולת ראשונה, על כל קצה: ${plist(p.c)} ק"ג.\nמשקולת שנייה, על כל קצה: ${plist(c2)} ק"ג.` };
    return { kind: 'prep', t: 'להכין לפני האימון', d: end };
  }
  const n = p.g === 'one' ? 1 : 2, ds = []; for (let q = 0; q < n; q++) ds.push(from.rods[q] ? delta(from.rods[q], to.rods[q]) : '');
  const pl = ds[0] === ds[1] || n === 1 ? (ds[0] && `${n === 1 ? 'במשקולת אחת, ' : ''}בכל קצה ${ds[0]} ק"ג.`) : ds.map((d, q) => d && `משקולת ${q ? 'שנייה' : 'ראשונה'}, בכל קצה: ${d} ק"ג.`).filter(Boolean).join(' ');
  if (from.bar !== to.bar) return { kind: 'bar', t: to.bar ? 'לחבר למוט W' : 'לפרק מהמוט', d: `${to.bar ? 'פותחים צד אחד בכל משקולת, משחילים דרך מחבר ה-T וסוגרים חזק.' : 'מוציאים את שתי המשקולות ממחברי ה-T.'} ${pl || 'אותן צלחות בדיוק.'}` };
  return pl ? { kind: 'plates', t: 'להחליף צלחות', d: pl } : { kind: 'none', t: 'בלי החלפה', d: `ממשיכים עם אותן צלחות. ${end}` };
}
const EXTRA = { bar: 60, plates: 30 }; // seconds added to the rest before a changeover

// ---- sound: tones always, spoken Hebrew only where the device has a Hebrew voice
let ac, voice; const getV = () => { voice = window.speechSynthesis?.getVoices().find(v => /^(he|iw)/i.test(v.lang)); };
getV(); window.speechSynthesis?.addEventListener?.('voiceschanged', getV);
const beep = (f = 660, d = .09) => { if (!S.snd) return; try { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch {} };
const say = t => { if (!S.snd || !voice) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = voice; u.lang = voice.lang; u.rate = 1.1; speechSynthesis.speak(u); } catch {} };

// ---- rendering
const txt = (i, t) => { if ($(i).textContent !== t) $(i).textContent = t; };
const li = a => a.map(t => `<li>${t}</li>`).join('');
const repName = () => E().secs ? (E().uni ? 'שניות לכל צד' : 'שניות') : E().unit || (E().uni ? 'חזרות לכל צד' : 'חזרות');
const fmtSet = (a, g) => E().secs ? `${+a[1]} שנ'` : g === 'body' ? `${+a[1]}` : `${+a[0]} ק"ג × ${+a[1]}`;
function drawDays() { $('days').innerHTML = DAYS.map(d => `<button data-d="${d.id}" aria-pressed="${d.id === S.day}"><b>${d.t}</b><span>יום ${d.d}</span></button>`).join(''); $('level').value = S.level; }
function drawEx() {
  const e = E(), r = row();
  const part = day().plan.filter(p => EX[p[0]].kind === e.kind), at = part.indexOf(r) + 1;
  txt('name', e.n); txt('pos', `${e.kind === 'warm' ? 'חימום' : e.kind ? 'מתיחה' : 'תרגיל'} ${at} מתוך ${part.length} - ${GEAR[e.gear]}`);
  txt('goal', e.secs ? `${r[2]} ${repName()}` : e.kind ? `${r[2]}-${r[3]} חזרות קלות` : `${nSets(r)} סטים של ${r[2]}-${r[3]} ${repName()}, מנוחה ${e.rest} שניות`); if (!run) txt('go', goTxt());
  txt('why', e.why); txt('setup', e.set); txt('air', e.secs ? e.air : `${e.air} קצב: ${e.p[0]} - ${e.tempo[0]} שנ', ${e.p[1]} - ${e.tempo[2]} שנ'.`);
  $('how').innerHTML = li(e.how); $('no').innerHTML = li(e.no);
  $('chips').innerHTML = e.main.map(m => `<span class="x">${MUSCLES[m][0]}</span>`).join('') + e.help.map(m => `<span>${MUSCLES[m][0]} - ${e.kind === 'cool' ? 'נמתח גם' : 'מסייע'}</span>`).join('');
  $('prev').disabled = !S.ex; $('prev').style.opacity = S.ex ? 1 : .4; txt('next', S.ex < day().plan.length - 1 ? 'התרגיל הבא' : 'סיום אימון');
}
// on narrow screens anything to build or change goes above the demo, where it is seen without scrolling
const small = matchMedia('(max-width:1000px)'); let topBox = false;
const place = () => { const b = $('setupbox'), up = small.matches && topBox; if (up !== (b.parentElement === $('stage'))) up ? $('list').before(b) : $('setupspot').before(b); };
small.addEventListener('change', place);
function drawLog() {
  const e = E(), r = row(), d = done(id()), n = nSets(r), v = input();
  $('sets').innerHTML = d.map((a, i) => `<button data-s="${i}" aria-label="ביטול סט ${i + 1}">${fmtSet(a, e.gear)}</button>`).join('') + Array.from({ length: Math.max(0, n - d.length) }, (_, i) => `<span class="${i ? '' : 'on'}">סט ${d.length + i + 1}</span>`).join('');
  $('sets').hidden = !!e.kind && !d.length; txt('save', e.kind ? 'סימון כבוצע' : 'רישום סט בלי הדרכה');
  $('wbox').hidden = e.gear === 'body'; txt('wl', e.gear === 'db' ? 'ק"ג לכל משקולת' : e.gear === 'red' ? 'ק"ג לכל יד' : 'ק"ג'); txt('wv', String(v.w)); txt('rv', String(v.r)); txt('rlab', repName());
  const path = setups(), cg = change(path, S.ex), cur = path[S.ex]; 
  const first = S.ex ? null : path.map((p, i) => change(path, i)).find(c => c.kind === 'prep'), box = first || cg; // the very first screen shows what to build before warming up
  $('setupbox').hidden = !first && e.kind && e.gear === 'body'; txt('ch', box.t); txt('load', box.d); topBox = box.kind !== 'none'; place();
  let sw = 0; if (cur.c && cur.from.bar !== null) { const [c0, c1] = cur.from.rods, one = e.gear === 'one', w = c0 && (one || String(c0) === String(c1)) ? (c0[0] * 1.25 + c0[1] * 1.5 + c0[2] * 2) * (e.gear === 'ez' ? 4 : 2) : 0; if (w && w !== v.w && Math.abs(w - v.w) <= v.w * .35) sw = w; }
  $('same').hidden = !sw; $('same').dataset.w = sw; txt('same', `להישאר עם הצלחות הקודמות: ${sw} ק"ג`);
  const a = advice(id(), r);
  $('last').hidden = !!e.kind; txt('last', a ? `בפעם הקודמת: ${a.l.map(x => fmtSet(x, e.gear)).join(', ')}. ${a.top ? (a.up ? `כל הסטים מלאים - היום עולים ל-${a.up.w} ק"ג.` : 'כל הסטים מלאים - היום מאטים את הירידה או מוסיפים חזרות.') : 'היום מנסים להוסיף חזרה אחת לפחות.'}` : 'פעם ראשונה? להתחיל קל. בסוף הסט צריכות להישאר 2 חזרות ברזרבה.');
  const item = (p, i) => { const x = EX[p[0]], k = done(p[0]).length, m = nSets(p), c = change(path, i), w = path[i].w; return `<li class="${x.kind ? 'sub' : ''}">${!x.kind && ['plates', 'bar'].includes(c.kind) ? `<p>${c.t}</p>` : ''}<button data-i="${i}" aria-current="${i === S.ex}" class="${k >= m ? 'ok' : ''}"><b>${x.n}</b><i>${x.kind ? (k ? '✓' : '') : `${k}/${m}`}</i>${x.kind ? '' : `<small>${w ? +w + ' ק"ג' : 'משקל גוף'}</small>`}</button></li>`; };
  const all = day().plan.map((p, i) => [p, i]), kind = k => all.filter(([p]) => EX[p[0]].kind === k);
  const group = (k, t) => { const g = kind(k); return `<li><button class="g" data-i="${(g.find(([p]) => !done(p[0]).length) || g[0])[1]}" aria-expanded="${e.kind === k}"><b>${t}</b><i>${g.filter(([p]) => done(p[0]).length).length}/${g.length}</i></button></li>` + (e.kind === k ? g.map(q => item(...q)).join('') : ''); };
  $('list').innerHTML = group('warm', 'חימום') + kind(undefined).map(q => item(...q)).join('') + group('cool', 'מתיחות');
  drawWeek();
}
function drawWeek() {
  const s = new Date(); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - s.getDay()); const c = {}, g = {};
  DAYS.forEach(d => d.main.forEach(p => { const k = EX[p[0]].grp; g[k] = (g[k] || 0) + nSets(p); }));
  live().filter(x => x.at >= +s).forEach(x => Object.entries(x.ex).forEach(([k, l]) => { if (EX[k]?.grp) c[EX[k].grp] = (c[EX[k].grp] || 0) + l.length; }));
  $('week').innerHTML = Object.keys(GROUPS).map(k => `<div class="bar"><span>${GROUPS[k]}</span><div><i style="width:${Math.min(100, (c[k] || 0) / g[k] * 100)}%"></i></div><span>${c[k] || 0} מתוך ${g[k]}</span></div>`).join('');
  const h = live().slice(0, 12); $('hist').innerHTML = h.length ? h.map(x => { const d = DAYS.find(q => q.id === x.day); return `<div class="log"><span><b>${d ? d.t : ''}</b><br><span class="mut">${new Date(+x.at).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' })} - ${main(x) ? main(x) + ' סטים' : 'חימום או מתיחות בלבד'}</span></span><button data-x="${Object.keys(S.sess).indexOf(x.id)}">מחיקה</button></div>`; }).join('') : '<p class="mut" style="margin-top:8px">כאן יופיעו האימונים אחרי הסט הראשון.</p>';
}
function drawPlates() { S.plates.forEach((n, i) => { if (document.activeElement !== $('p' + i)) $('p' + i).value = n; }); const m = g => options(g).slice(-1)[0].w; txt('pmax', `המקסימום שיוצא מזה: ${m('db')} ק"ג לכל משקולת או ${m('ez')} ק"ג על מוט W, עם עד 4 צלחות בכל קצה.`); }
const drawAll = () => { drawDays(); drawEx(); drawLog(); drawPlates(); };

// ---- figure clock and guided set
let ok = false, play = !matchMedia('(prefers-reduced-motion: reduce)').matches, slow = false, clock = 0, prevT = 0, run = null, vis = true;
try { Coach.init($('cv')); ok = true; } catch { txt('phase', 'ההדגמה לא נתמכת בדפדפן הזה'); txt('sub', 'ההוראות הכתובות מופיעות למטה'); document.querySelector('.tools').hidden = true; }
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
function phaseAt(c, T) { const sum = T[0] + T[1] + T[2] + T[3], k = Math.floor(c / sum); let x = c - k * sum; for (let i = 0; i < 4; i++) { if (x < T[i]) return { k, i, x: x / T[i], left: T[i] - x }; x -= T[i]; } return { k, i: 3, x: 1, left: 0 }; }
const height = p => p.i === 0 ? ease(p.x) : p.i === 1 ? 1 : p.i === 2 ? 1 - ease(p.x) : 0;
function show(flip) { clock = 0; if (ok) Coach.select(id(), flip); document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', false)); }
const goTxt = () => E().kind === 'cool' ? 'התחלת מתיחה' : E().kind ? 'התחלת חימום' : 'התחלת סט';
function stopRun() { run = null; txt('rep', ''); txt('go', goTxt()); }
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (ts - prevT) / 1000 || 0); prevT = ts; tickRest();
  const e = E(), T = e.tempo; let t;
  if (run && run.wait > 0) { // countdown before a set or a side change
    const b = Math.ceil(run.wait); run.wait -= dt; const c = Math.ceil(run.wait); if (c !== b) { beep(c > 0 ? 520 : 900, c > 0 ? .1 : .3); if (c > 0 && c < 4) say(['', 'אחת', 'שתיים', 'שלוש'][c]); }
    txt('phase', run.side ? 'להחליף צד' : 'להתכונן'); txt('sub', e.cue[0]); txt('rep', String(Math.max(1, c))); t = 0; clock = 0; run.last = '';
  } else if (run && e.secs) { // timed: a held stretch, or continuous movement
    run.el += dt; clock += dt; const v = input(), left = Math.ceil(v.r - run.el);
    if (e.hold) { t = ease(Math.min(1, run.el / 2)) - .025 * (1 - Math.cos(Math.max(0, run.el - 2) * 1.4)); txt('phase', run.el < 2 ? e.p[0] : 'להחזיק ולנשום'); } else { const p = phaseAt(clock, T); t = height(p); txt('phase', e.n); }
    txt('sub', e.cue[Math.min(2, Math.floor(run.el / v.r * 3))]);
    if (left !== run.last) { run.last = left; txt('rep', String(Math.max(0, left))); if (left > 0 && left <= 3) beep(520); if (left === Math.round(v.r / 2)) say(e.cue[1]); }
    if (left <= 0) { beep(900, .3); if (e.uni && !run.side) { say('להחליף צד'); run.side = 1; run.wait = 5; run.el = 0; if (ok) Coach.select(id(), true); } else finish(); }
  } else {
    if (run || play) clock += dt * (slow && !run ? .4 : 1);
    const p = phaseAt(clock, T); t = height(p);
    const nm = p.i === 0 ? e.p[0] : p.i === 2 ? e.p[1] : 'להחזיק'; txt('phase', nm); txt('sub', (p.i === 0 || p.i === 2) && T[p.i] >= 2 ? `עוד ${Math.ceil(p.left)} שנ'` : ' ');
    if (run) {
      const key = p.k + '-' + p.i; if (key !== run.last) { run.last = key; if (p.i === 0) beep(440); if (p.i === 2) beep(620);
        if (p.k !== run.reps) { run.reps = p.k; const goal = row()[3]; txt('rep', String(p.k));
          if (e.uni && !run.side && p.k >= input().r) { say('להחליף צד'); run.side = 1; run.wait = 6; run.reps = 0; if (ok) Coach.select(id(), true); }
          else if (p.k >= goal) { finish(); }
          else say(p.k % 3 === 2 ? `${p.k}. ${e.cue[(p.k / 3 | 0) % 3]}` : String(p.k)); } }
      if (run && !run.wait) run.wait = 0;
    }
  }
  if (ok && vis && !document.hidden) Coach.render(t);
}
function start() { S.rest = null; run = { reps: 0, el: 0, side: 0, wait: 5, last: '' }; clock = 0; if (ok) Coach.select(id()); beep(520); txt('go', E().kind ? 'סיימתי' : 'סיימתי את הסט'); txt('rep', '5'); drawRest(); if (innerWidth <= 860) $('stage').scrollIntoView({ behavior: play ? 'smooth' : 'auto' }); }
function finish() {
  if (E().secs) { const some = run.el >= 5 || run.side; stopRun(); show(); return some ? log(true) : drawLog(); }
  const v = input(), r = run.reps; if (E().uni ? run.side : 1) { if (r > 0) v.r = E().uni ? Math.min(v.r, Math.max(r, 1)) : r; } const none = !r && !run.side; stopRun(); show(); if (none) return drawLog(); log(true); }
function log(guided) { // guided: the coach ran it, so warm-ups and stretches flow into each other
  const v = input(); let s = today(); if (!s) { const i = 's' + now(); s = S.sess[i] = { id: i, day: S.day, at: now(), ex: {} }; }
  (s.ex[id()] ||= []).push([v.w, v.r]); touch(s);
  const n = nSets(row()), k = done(id()).length, last = S.ex === day().plan.length - 1, nk = !last && EX[day().plan[S.ex + 1][0]].kind, all = (last && k >= n) || day().plan.every(p => done(p[0]).length >= nSets(p));
  if (all) { S.rest = null; over(); } else { const nx = k >= n && S.ex < day().plan.length - 1 ? change(setups(), S.ex + 1) : null; S.rest = { end: now() + (E().rest + (nx && EXTRA[nx.kind] || 0)) * 1000, next: k >= n, auto: !!(guided && nk && nk === E().kind), ch: nx && nx.kind !== 'none' ? `${nx.t}: ${nx.d}` : '' }; say(E().kind ? 'יופי' : k >= n ? 'כל הכבוד, סיימת את התרגיל' : 'סט מצוין, מנוחה'); }
  keep(); drawLog(); drawRest();
}
function over() { const s = today(); const n = s ? main(s) : 0; txt('dtext', n ? `האימון נשמר: ${n} סטים. האימון הבא בתור: ${DAYS[(DAYS.indexOf(day()) + 1) % 4].t}.` : 'עוד לא נרשמו סטים באימון הזה.'); $('done').hidden = false; if (n) say('האימון הסתיים, כל הכבוד'); }
let lastSec = -1;
function drawRest() { lastSec = -1; tickRest(); txt('rc', S.rest?.ch || ''); $('rc').hidden = !S.rest?.ch; $('rest').hidden = !S.rest; }
function tickRest() {
  if (!S.rest) return; const l = Math.ceil((S.rest.end - now()) / 1000); if (l === lastSec) return; lastSec = l;
  if (l <= 0) { const n = S.rest.next, late = l < -5, auto = S.rest.auto && l > -12; S.rest = null; keep(); drawRest(); if (!late) { beep(900, .4); say('סוף המנוחה'); } if (n && S.ex < day().plan.length - 1) { go(S.ex + 1); if (auto) start(); } return; }
  if (l <= 3) beep(520); txt('rt', Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0')); txt('rl', S.rest.next && S.ex < day().plan.length - 1 ? (S.rest.auto ? 'מיד ממשיכים: ' : 'מנוחה, ואז: ') + EX[day().plan[S.ex + 1][0]].n : 'מנוחה');
}
function go(i) { stopRun(); S.ex = i; keep(); drawEx(); drawLog(); show(); }

// ---- events
$('days').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { S.day = b.dataset.d; S.rest = null; go(0); drawDays(); drawRest(); } };
$('list').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { S.rest = null; go(+b.dataset.i); drawRest(); $('stage').scrollIntoView({ behavior: play ? 'smooth' : 'auto' }); } };
$('level').onchange = e => { S.level = e.target.value; setT(); drawEx(); drawLog(); };
$('go').onclick = () => run ? finish() : start();
$('save').onclick = () => { stopRun(); show(); log(); };
$('prev').onclick = () => { if (S.ex) { S.rest = null; drawRest(); go(S.ex - 1); } };
$('next').onclick = () => { S.rest = null; drawRest(); if (S.ex < day().plan.length - 1) go(S.ex + 1); else over(); };
$('dok').onclick = () => $('done').hidden = true;
$('sets').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; if (b.dataset.y) { const s = today(); s.ex[id()].splice(+b.dataset.s, 1); if (!s.ex[id()].length) delete s.ex[id()]; if (!Object.keys(s.ex).length) s.del = true; touch(s); S.rest = null; drawRest(); drawLog(); } else { b.dataset.y = 1; b.textContent = 'למחוק?'; setTimeout(() => b.isConnected && drawLog(), 3000); } };
$('hist').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.y) { const s = Object.values(S.sess)[+b.dataset.x]; s.del = true; touch(s); drawLog(); } else { b.dataset.y = 1; b.textContent = 'למחוק?'; } };
const step = (d) => { const o = options(E().gear), v = input(), i = o.findIndex(q => q.w === v.w); v.w = o[Math.max(0, Math.min(o.length - 1, i + d))].w; keep(); drawLog(); };
const reps = d => { const v = input(), q = E().secs ? 5 : 1; v.r = Math.max(q, Math.min(E().secs ? 180 : 99, v.r + d * q)); keep(); drawLog(); };
$('same').onclick = e => { input().w = +e.currentTarget.dataset.w; keep(); drawLog(); };
$('wm').onclick = () => step(-1); $('wp').onclick = () => step(1); $('rm').onclick = () => reps(-1); $('rp').onclick = () => reps(1);
$('r15').onclick = () => { if (S.rest) { S.rest.end += 15000; keep(); } }; $('rs').onclick = () => { if (S.rest) { S.rest.end = now() - 9000; tickRest(); } };
const drawPlay = () => { txt('play', play ? 'עצירה' : 'הפעלה'); }; $('play').onclick = () => { play = !play; drawPlay(); }; drawPlay();
$('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); };
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { Coach.view(b.dataset.v); document.querySelectorAll('[data-v]').forEach(q => q.setAttribute('aria-pressed', q === b)); });
const drawSnd = () => { txt('snd', S.snd ? 'קול פועל' : 'קול כבוי'); $('snd').setAttribute('aria-pressed', S.snd); }; $('snd').onclick = () => { S.snd = !S.snd; if (!S.snd) window.speechSynthesis?.cancel(); keep(); drawSnd(); beep(); }; drawSnd();
[0, 1, 2].forEach(i => $('p' + i).oninput = e => { S.plates[i] = Math.max(0, Math.min(40, parseInt(e.target.value) || 0)); setT(); drawPlates(); drawLog(); });
// rest timer and start button stay on screen: always docked on narrow screens, and on wide ones once their own spot scrolls away
let seen = true;
const dock = () => { const f = small.matches || !seen, d = $('dock'); if (f) document.body.style.paddingBottom = d.offsetHeight + 'px'; else document.body.style.paddingBottom = ''; if (!small.matches && f && !d.classList.contains('fix')) $('dockbox').style.minHeight = d.offsetHeight + 'px'; if (!f || small.matches) $('dockbox').style.minHeight = ''; d.classList.toggle('fix', f); };
const io2 = new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; dock(); }); io2.observe($('dockbox')); small.addEventListener('change', dock); const ro = new ResizeObserver(dock); ro.observe($('dock')); dock();
const io1 = new IntersectionObserver(x => vis = x[0].isIntersecting); io1.observe($('cv'));

// ---- account storage: the viewer's own private folder. Local copy first, newest edit wins.
let col = null, chain = Promise.resolve(); const wait = {};
const put = (k, v) => { if (!col) return; clearTimeout(wait[k]); wait[k] = setTimeout(() => { chain = chain.then(() => col.doc(k).set(JSON.parse(JSON.stringify(v())))).then(() => txt('sync', 'האימונים נשמרים בחשבון שלך, פרטי.'), () => txt('sync', 'השמירה לחשבון נכשלה. האימונים שמורים במכשיר הזה.')); }, 500); };
function touch(s) { s.u = now(); keep(); put(s.id, () => s); }
const prefs = () => ({ plates: S.plates, level: S.level, u: S.su, v: 2 });
function setT() { S.su = now(); keep(); put('prefs', prefs); }
const good = d => d && typeof d.id === 'string' && +d.at && d.ex && typeof d.ex === 'object' && Object.values(d.ex).every(l => Array.isArray(l) && l.every(Array.isArray));
async function connect() {
  txt('sync', 'האימונים שמורים במכשיר הזה.');
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]); const uid = await user?.id(); if (!db || !uid) return;
    const c = db.collection('data/users/' + uid); let first = true;
    c.onSnapshot(q => {
      const seen = {}; let ch = false;
      q.docs.forEach(s => { const d = s.data(); seen[s.id] = +d.u || 0; if (s.id === 'prefs') { if (d.u > S.su && Array.isArray(d.plates)) { if (d.v === 2) S.plates = [0, 1, 2].map(i => +d.plates[i] || 0); else S.su = 0; S.level = d.level === 'full' ? 'full' : 'easy'; S.su = d.u; ch = true; } } else if (good(d) && (!S.sess[d.id] || d.u > S.sess[d.id].u)) { S.sess[d.id] = JSON.parse(JSON.stringify(d)); ch = true; } });
      if (ch) { keep(); drawAll(); }
      if (first && !q.metadata?.fromCache) { first = false; col = c; txt('sync', 'האימונים נשמרים בחשבון שלך, פרטי.'); Object.values(S.sess).forEach(s => { if (!(seen[s.id] >= s.u)) put(s.id, () => s); }); if (S.su && !(seen.prefs >= S.su)) put('prefs', prefs); }
    }, () => txt('sync', 'אין כרגע חיבור לחשבון. האימונים שמורים במכשיר הזה.'));
  } catch {}
}
drawAll(); drawRest(); show(); keep(); requestAnimationFrame(frame); connect();
}
