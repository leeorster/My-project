{
const $ = i => document.getElementById(i), KEY = 'coach-v1', now = () => Date.now();
const dayKey = d => { d = new Date(d); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
// ---- state. sessions: {id: {id, day, at, u, ex: {exId: [[weight, reps], ...]}, del}}
let S = { sess: {}, plates: [4, 8, 4], level: 'easy', su: 0, day: null, ex: 0, inp: {}, snd: true, rest: null };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const live = () => Object.values(S.sess).filter(s => !s.del).sort((a, b) => b.at - a.at);
if (!DAYS.some(d => d.id === S.day)) S.day = 'd1';
{ const l = live()[0]; if (l && dayKey(l.at) !== dayKey(now()) && S.seen !== dayKey(now())) { S.day = DAYS[(DAYS.findIndex(d => d.id === l.day) + 1) % 4].id; S.ex = 0; } S.seen = dayKey(now()); }
const day = () => DAYS.find(d => d.id === S.day), row = () => day().plan[S.ex] || day().plan[S.ex = 0], id = () => row()[0], E = () => EX[id()];
const nSets = r => S.level === 'easy' ? Math.max(2, r[1] - 1) : r[1];
const today = () => live().find(s => s.day === S.day && dayKey(s.at) === dayKey(now()));
const done = x => today()?.ex[x] || [];

// ---- plates: which weights can be built, and how
const PW = [1.25, 1.5, 2];
function options(gear) {
  if (gear === 'red') return [{ w: 2 }, { w: 3 }];
  if (gear === 'roll') return [...PW, 2.5, 2.75, 3, 3.25, 3.5, 4, 5, 6].sort((a, b) => a - b).map(w => ({ w }));
  if (gear === 'body') return [{ w: 0 }];
  const per = gear === 'one' ? 2 : 4, mul = gear === 'ez' ? 4 : 2, m = {}, c = S.plates.map(n => Math.floor((+n || 0) / per));
  for (let a = 0; a <= c[0]; a++) for (let b = 0; b <= c[1]; b++) for (let d = 0; d <= c[2]; d++) { const k = a + b + d; if (!k || k > 4) continue; const w = (a * 1.25 + b * 1.5 + d * 2) * mul; if (!m[w] || m[w].k > k) m[w] = { w, k, c: [a, b, d] }; }
  const o = Object.values(m).sort((x, y) => x.w - y.w); return o.length ? o : [{ w: 0, k: 0, c: [0, 0, 0] }];
}
const near = (g, w) => options(g).reduce((a, b) => Math.abs(b.w - w) < Math.abs(a.w - w) ? b : a);
const prevLog = x => live().find(s => s !== today() && s.ex[x]?.length);
function advice(x, r) { // double progression
  const p = prevLog(x); if (!p) return null; const l = p.ex[x], w = Math.max(...l.map(a => a[0])), o = options(EX[x].gear), up = o.find(q => q.w > w);
  const top = l.length >= nSets(r) && l.every(a => a[1] >= r[3] && a[0] === w); return { l, w: top && up ? up.w : w, top, up };
}
function input() {
  const k = S.day + id(); let v = S.inp[k];
  if (!v || v.d !== dayKey(now())) { const a = advice(id(), row()); v = S.inp[k] = { w: a ? a.w : E().w, r: row()[2], d: dayKey(now()) }; }
  v.w = near(E().gear, v.w).w; return v;
}

// ---- sound: tones always, spoken Hebrew only where the device has a Hebrew voice
let ac, voice; const getV = () => { voice = window.speechSynthesis?.getVoices().find(v => /^(he|iw)/i.test(v.lang)); };
getV(); window.speechSynthesis?.addEventListener?.('voiceschanged', getV);
const beep = (f = 660, d = .09) => { if (!S.snd) return; try { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch {} };
const say = t => { if (!S.snd || !voice) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.voice = voice; u.lang = voice.lang; u.rate = 1.1; speechSynthesis.speak(u); } catch {} };

// ---- rendering
const txt = (i, t) => { if ($(i).textContent !== t) $(i).textContent = t; };
const li = a => a.map(t => `<li>${t}</li>`).join('');
const repName = () => E().unit || (E().uni ? 'חזרות לכל צד' : 'חזרות');
const fmtSet = (a, g) => g === 'body' ? `${+a[1]}` : `${+a[0]} ק"ג × ${+a[1]}`;
function drawDays() { $('days').innerHTML = DAYS.map(d => `<button data-d="${d.id}" aria-pressed="${d.id === S.day}"><b>${d.t}</b><span>יום ${d.d}</span></button>`).join(''); $('level').value = S.level; }
function drawEx() {
  const e = E(), r = row();
  txt('name', e.n); txt('pos', `תרגיל ${S.ex + 1} מתוך ${day().plan.length} - ${GEAR[e.gear]}`); txt('goal', `${nSets(r)} סטים של ${r[2]}-${r[3]} ${repName()}, מנוחה ${e.rest} שניות`);
  txt('why', e.why); txt('setup', e.set); txt('air', `${e.air} קצב: ${e.p[0]} - ${e.tempo[0]} שנ', ${e.p[1]} - ${e.tempo[2]} שנ'.`);
  $('how').innerHTML = li(e.how); $('no').innerHTML = li(e.no);
  $('chips').innerHTML = e.main.map(m => `<span class="x">${MUSCLES[m][0]}</span>`).join('') + e.help.map(m => `<span>${MUSCLES[m][0]} - מסייע</span>`).join('');
  $('prev').disabled = !S.ex; $('prev').style.opacity = S.ex ? 1 : .4; txt('next', S.ex < day().plan.length - 1 ? 'התרגיל הבא' : 'סיום אימון');
}
function drawLog() {
  const e = E(), r = row(), d = done(id()), n = nSets(r), v = input();
  $('sets').innerHTML = d.map((a, i) => `<button data-s="${i}" aria-label="ביטול סט ${i + 1}">${fmtSet(a, e.gear)}</button>`).join('') + Array.from({ length: Math.max(0, n - d.length) }, (_, i) => `<span class="${i ? '' : 'on'}">סט ${d.length + i + 1}</span>`).join('');
  $('wbox').hidden = e.gear === 'body'; txt('wl', e.gear === 'db' ? 'ק"ג לכל משקולת' : e.gear === 'red' ? 'ק"ג לכל יד' : 'ק"ג'); txt('wv', String(v.w)); txt('rv', String(v.r)); txt('rlab', repName());
  const o = near(e.gear, v.w); $('load').hidden = !o.c;
  if (o.c) { const s = o.c.map((c, i) => c ? `${c} × ${PW[i]}` : '').filter(Boolean).join(' + '); txt('load', o.k ? `הרכבה: ${s} ק"ג על כל אחד מ-${e.gear === 'one' ? 2 : 4} הקצוות. המשקל הוא של הצלחות בלבד, בלי המוט.` : 'אין מספיק צלחות להרכבה. אפשר לעדכן את המלאי בהמשך העמוד.'); }
  const a = advice(id(), r);
  txt('last', a ? `בפעם הקודמת: ${a.l.map(x => fmtSet(x, e.gear)).join(', ')}. ${a.top ? (a.up ? `כל הסטים מלאים - היום עולים ל-${a.up.w} ק"ג.` : 'כל הסטים מלאים - היום מאטים את הירידה או מוסיפים חזרות.') : 'היום מנסים להוסיף חזרה אחת לפחות.'}` : 'פעם ראשונה? להתחיל קל. בסוף הסט צריכות להישאר 2 חזרות ברזרבה.');
  txt('dt', day().t); txt('dd', `${day().plan.length} תרגילים, ${day().plan.reduce((q, x) => q + nSets(x), 0)} סטים. יום ${day().d}. התרגילים מסודרים כך שמחליפים בין משקולות למוט פעם אחת לכל היותר.`);
  $('list').innerHTML = day().plan.map((p, i) => { const k = done(p[0]).length, m = nSets(p); return `<button data-i="${i}" aria-current="${i === S.ex}" class="${k >= m ? 'ok' : ''}"><b>${EX[p[0]].n}</b><i>${k}/${m}</i><small>${EX[p[0]].main.map(x => MUSCLES[x][0]).join(', ')} - ${p[2]}-${p[3]} ${EX[p[0]].unit || 'חזרות'}</small></button>`; }).join('');
  drawWeek();
}
function drawWeek() {
  const s = new Date(); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - s.getDay()); const c = {}, g = {};
  DAYS.forEach(d => d.plan.forEach(p => { const k = EX[p[0]].grp; g[k] = (g[k] || 0) + nSets(p); }));
  live().filter(x => x.at >= +s).forEach(x => Object.entries(x.ex).forEach(([k, l]) => { if (EX[k]) c[EX[k].grp] = (c[EX[k].grp] || 0) + l.length; }));
  $('week').innerHTML = Object.keys(GROUPS).map(k => `<div class="bar"><span>${GROUPS[k]}</span><div><i style="width:${Math.min(100, (c[k] || 0) / g[k] * 100)}%"></i></div><span>${c[k] || 0} מתוך ${g[k]}</span></div>`).join('');
  const h = live().slice(0, 12); $('hist').innerHTML = h.length ? h.map(x => { const d = DAYS.find(q => q.id === x.day); return `<div class="log"><span><b>${d ? d.t : ''}</b><br><span class="mut">${new Date(+x.at).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' })} - ${Object.values(x.ex).reduce((a, l) => a + l.length, 0)} סטים</span></span><button data-x="${Object.keys(S.sess).indexOf(x.id)}">מחיקה</button></div>`; }).join('') : '<p class="mut" style="margin-top:8px">כאן יופיעו האימונים אחרי הסט הראשון.</p>';
}
function drawPlates() { S.plates.forEach((n, i) => { if (document.activeElement !== $('p' + i)) $('p' + i).value = n; }); const m = g => options(g).slice(-1)[0].w; txt('pmax', `המקסימום שיוצא מזה: ${m('db')} ק"ג לכל משקולת בזוג, ${m('one')} ק"ג למשקולת אחת, ${m('ez')} ק"ג על מוט W.`); }
const drawAll = () => { drawDays(); drawEx(); drawLog(); drawPlates(); };

// ---- figure clock and guided set
let ok = false, play = !matchMedia('(prefers-reduced-motion: reduce)').matches, slow = false, clock = 0, prevT = 0, run = null, vis = true;
try { Coach.init($('cv')); ok = true; } catch { txt('phase', 'ההדגמה לא נתמכת בדפדפן הזה'); txt('sub', 'ההוראות הכתובות מופיעות למטה'); document.querySelector('.tools').hidden = true; }
const ease = x => x < .5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2;
function phaseAt(c, T) { const sum = T[0] + T[1] + T[2] + T[3], k = Math.floor(c / sum); let x = c - k * sum; for (let i = 0; i < 4; i++) { if (x < T[i]) return { k, i, x: x / T[i], left: T[i] - x }; x -= T[i]; } return { k, i: 3, x: 1, left: 0 }; }
const height = p => p.i === 0 ? ease(p.x) : p.i === 1 ? 1 : p.i === 2 ? 1 - ease(p.x) : 0;
function show(flip) { clock = 0; if (ok) Coach.select(id(), flip); document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', false)); }
function stopRun() { run = null; txt('rep', ''); txt('go', 'התחלת סט'); }
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (ts - prevT) / 1000 || 0); prevT = ts; tickRest();
  const e = E(), T = e.tempo; let t;
  if (run && run.wait > 0) { // countdown before a set or a side change
    const b = Math.ceil(run.wait); run.wait -= dt; const c = Math.ceil(run.wait); if (c !== b) { beep(c > 0 ? 520 : 900, c > 0 ? .1 : .3); if (c > 0 && c < 4) say(['', 'אחת', 'שתיים', 'שלוש'][c]); }
    txt('phase', run.side ? 'מחליפים צד' : 'להתכונן'); txt('sub', e.cue[0]); txt('rep', String(Math.max(1, c))); t = 0; clock = 0; run.last = '';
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
function start() { S.rest = null; run = { reps: 0, side: 0, wait: 5, last: '' }; clock = 0; if (ok) Coach.select(id()); beep(520); txt('go', 'סיימתי את הסט'); txt('rep', '5'); drawRest(); if (innerWidth <= 860) $('stage').scrollIntoView({ behavior: play ? 'smooth' : 'auto' }); }
function finish() { const v = input(), r = run.reps; if (E().uni ? run.side : 1) { if (r > 0) v.r = E().uni ? Math.min(v.r, Math.max(r, 1)) : r; } const none = !r && !run.side; stopRun(); show(); if (none) return drawLog(); log(); }
function log() {
  const v = input(); let s = today(); if (!s) { const i = 's' + now(); s = S.sess[i] = { id: i, day: S.day, at: now(), ex: {} }; }
  (s.ex[id()] ||= []).push([v.w, v.r]); touch(s);
  const n = nSets(row()), k = done(id()).length, all = day().plan.every(p => done(p[0]).length >= nSets(p));
  if (all) { S.rest = null; over(); } else { S.rest = { end: now() + E().rest * 1000, next: k >= n }; say(k >= n ? 'כל הכבוד, סיימת את התרגיל' : 'סט מצוין, מנוחה'); }
  keep(); drawLog(); drawRest();
}
function over() { const s = today(); const n = s ? Object.values(s.ex).reduce((a, l) => a + l.length, 0) : 0; txt('dtext', n ? `האימון נשמר: ${n} סטים. האימון הבא בתור: ${DAYS[(DAYS.indexOf(day()) + 1) % 4].t}.` : 'עוד לא נרשמו סטים באימון הזה.'); $('done').hidden = false; if (n) say('האימון הסתיים, כל הכבוד'); }
function drawRest() { $('rest').hidden = !S.rest; }
let lastSec = -1;
function tickRest() {
  if (!S.rest) return; const l = Math.ceil((S.rest.end - now()) / 1000); if (l === lastSec) return; lastSec = l;
  if (l <= 0) { const n = S.rest.next, late = l < -5; S.rest = null; keep(); drawRest(); if (!late) { beep(900, .4); say('סוף המנוחה'); } if (n && S.ex < day().plan.length - 1) go(S.ex + 1); return; }
  if (l <= 3) beep(520); txt('rt', Math.floor(l / 60) + ':' + String(l % 60).padStart(2, '0')); txt('rl', S.rest.next && S.ex < day().plan.length - 1 ? 'מנוחה, ואז: ' + EX[day().plan[S.ex + 1][0]].n : 'מנוחה');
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
const reps = d => { const v = input(); v.r = Math.max(1, Math.min(99, v.r + d)); keep(); drawLog(); };
$('wm').onclick = () => step(-1); $('wp').onclick = () => step(1); $('rm').onclick = () => reps(-1); $('rp').onclick = () => reps(1);
$('r15').onclick = () => { if (S.rest) { S.rest.end += 15000; keep(); } }; $('rs').onclick = () => { if (S.rest) { S.rest.end = now() - 9000; } };
const drawPlay = () => { txt('play', play ? 'עצירה' : 'הפעלה'); }; $('play').onclick = () => { play = !play; drawPlay(); }; drawPlay();
$('slow').onclick = () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); };
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { Coach.view(b.dataset.v); document.querySelectorAll('[data-v]').forEach(q => q.setAttribute('aria-pressed', q === b)); });
const drawSnd = () => { txt('snd', S.snd ? 'קול פועל' : 'קול כבוי'); $('snd').setAttribute('aria-pressed', S.snd); }; $('snd').onclick = () => { S.snd = !S.snd; if (!S.snd) window.speechSynthesis?.cancel(); keep(); drawSnd(); beep(); }; drawSnd();
[0, 1, 2].forEach(i => $('p' + i).oninput = e => { S.plates[i] = Math.max(0, Math.min(40, parseInt(e.target.value) || 0)); setT(); drawPlates(); drawLog(); });
new IntersectionObserver(x => vis = x[0].isIntersecting).observe($('cv'));

// ---- account storage: the viewer's own private folder. Local copy first, newest edit wins.
let col = null, chain = Promise.resolve(); const wait = {};
const put = (k, v) => { if (!col) return; clearTimeout(wait[k]); wait[k] = setTimeout(() => { chain = chain.then(() => col.doc(k).set(JSON.parse(JSON.stringify(v())))).then(() => txt('sync', 'האימונים נשמרים בחשבון שלך, פרטי.'), () => txt('sync', 'השמירה לחשבון נכשלה. האימונים שמורים במכשיר הזה.')); }, 500); };
function touch(s) { s.u = now(); keep(); put(s.id, () => s); }
const prefs = () => ({ plates: S.plates, level: S.level, u: S.su });
function setT() { S.su = now(); keep(); put('prefs', prefs); }
const good = d => d && typeof d.id === 'string' && +d.at && d.ex && typeof d.ex === 'object' && Object.values(d.ex).every(l => Array.isArray(l) && l.every(Array.isArray));
async function connect() {
  txt('sync', 'האימונים שמורים במכשיר הזה.');
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]); const uid = await user?.id(); if (!db || !uid) return;
    const c = db.collection('data/users/' + uid); let first = true;
    c.onSnapshot(q => {
      const seen = {}; let ch = false;
      q.docs.forEach(s => { const d = s.data(); seen[s.id] = +d.u || 0; if (s.id === 'prefs') { if (d.u > S.su && Array.isArray(d.plates)) { S.plates = [0, 1, 2].map(i => +d.plates[i] || 0); S.level = d.level === 'full' ? 'full' : 'easy'; S.su = d.u; ch = true; } } else if (good(d) && (!S.sess[d.id] || d.u > S.sess[d.id].u)) { S.sess[d.id] = JSON.parse(JSON.stringify(d)); ch = true; } });
      if (ch) { keep(); drawAll(); }
      if (first && !q.metadata?.fromCache) { first = false; col = c; txt('sync', 'האימונים נשמרים בחשבון שלך, פרטי.'); Object.values(S.sess).forEach(s => { if (!(seen[s.id] >= s.u)) put(s.id, () => s); }); if (S.su && !(seen.prefs >= S.su)) put('prefs', prefs); }
    }, () => txt('sync', 'אין כרגע חיבור לחשבון. האימונים שמורים במכשיר הזה.'));
  } catch {}
}
drawAll(); drawRest(); show(); keep(); requestAnimationFrame(frame); connect();
}
