{
const KEY = 'gymlog-prototype-1', LB = 2.2046226;
const app = document.getElementById('app'), sheetEl = document.getElementById('sheet'), toastEl = document.getElementById('toast');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const clone = o => JSON.parse(JSON.stringify(o));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysAgo = n => { const d = new Date(); d.setHours(18, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const clock = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- state ---------- */
const bridge = () => window.webkit?.messageHandlers?.google;   // present only inside the iPhone app
// The public web app (window.GYMLOG_WEB) and the iPhone app hold real records: no samples, no prototype wording.
const site = () => window.GYMLOG_WEB === true, real = () => !!bridge() || site();
let S;                                   // everything that is saved
const UI0 = { tab: 'gym', metric: 'vol', day: null, bodyMode: 'rec', muscle: null, ex: null, sheet: null, g: 0, prog: 'min', range: 7, drange: 7, mrange: 7, mm: 'reps', open: {}, feed: 8, bar: null, nav: [], pos: {}, tq: '', tm: '', tt: '', ts: 'new', over: [], et: 'about', stt: 'data', outR: 0, outF: 'csv' };
let ui = { ...UI0, nav: [], pos: {}, over: [] };
const SET0 = () => { const id = uid(); return { sex: '', birth: '', h: null, hr: null, zones: [59, 69, 79, 89], exp: '', aim: [], avoid: [], no: [], fav: [], hide: [], col: {}, goals: [], ext: true, w0: 1, en: false, dist: 'km', sets: 3, rest: 90, auto: true, vib: true, snd: true, bark: 20, barl: 45, awake: false, calm: false, cloud: true, gyms: [{ id, name: '我的健身房', off: [] }], gym: id }; };

const newItem = (ex, kg, r) => ({ id: uid(), ex, w: { v: kg, u: 'kg' }, r });
const newBlock = (items, sets = 3, rest = 90, drop = null) => ({ id: uid(), sets, rest, drop, items });

function fresh() {
  const tpls = SAMPLE_TEMPLATES.map(t => ({ id: uid(), name: t.name, blocks: t.blocks.map(b => newBlock(b.x.map(x => newItem(...x)), b.sets, b.rest, b.drop ? { ...b.drop } : null)) }));
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const hist = []; let k = 0;
  for (let n = 118; n >= 1; n--) {
    const d = daysAgo(n), wd = d.getDay();
    if (n === 2) continue;   // always leave a workout yesterday, so the sample recovery map has something to show
    if (n > 7 && (![1, 3, 5].includes(wd) && !(wd === 6 && rnd() > .6) || rnd() < .13) || n <= 7 && n !== 1 && ![1, 3, 5].includes(wd)) continue;
    const t = tpls[k++ % 3], prog = 1 - n / 118 * .18, rpe = 6 + Math.floor(rnd() * 4), sets = [];
    t.blocks.forEach((b, bi) => { for (let s = 0; s < b.sets; s++) b.items.forEach((it, i) =>
      sets.push({ ex: it.ex, w: { v: Math.round(it.w.v * prog / 2.5) * 2.5, u: 'kg' }, r: Math.max(4, it.r - Math.floor(rnd() * 2)), b: bi, i, ...(i || !sets.length ? {} : { rest: b.rest + Math.round(rnd() * 60 - 15) }) })); });
    const min = 48 + Math.floor(rnd() * 24);
    hist.push({ id: uid(), day: ymd(d), at: +d, name: t.name, tpl: t.id, min, rpe, kcal: kcal(min, rpe, 72), sets });
  }
  if (real()) hist.length = 0;   // samples are only for the prototype
  return { unit: 'kg', bw: { v: 72, u: 'kg' }, tpls, hist, custom: {}, learn: {}, fac: {}, asked: {}, exn: {}, bwl: [], W: null, edit: null, set: SET0() };
}
// S.rv counts saves. The iPhone app keeps a second copy outside the web view (bridge `store`), and the newer one wins at start.
const sbridge = () => window.webkit?.messageHandlers?.store, sAsk = (op, o = {}) => sbridge().postMessage({ op, ...o });
let saveT = null, storeT = null;
const save = () => { clearTimeout(saveT); saveT = null; S.rv = (S.rv || 0) + 1; let t; try { t = JSON.stringify(S); localStorage.setItem(KEY, t); } catch { if (t) store(t); return false; } store(t); return true; };
const store = (t, now) => { if (!sbridge()) return; clearTimeout(storeT); const f = () => { storeT = null; sAsk('set', { rev: S.rv, text: t }).catch(() => { }); }; if (now || document.visibilityState === 'hidden') f(); else storeT = setTimeout(f, 700); };
const saveSoon = () => { if (saveT === null) saveT = setTimeout(kept, 80); };
const flush = () => { if (!S) return; if (saveT !== null) kept(); if (storeT !== null) store(JSON.stringify(S), true); };
const kept = () => { if (save()) full = false; else if (!full) { full = true; open('full'); render(); } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); window.addEventListener('pagehide', flush);

/* ---------- domain ---------- */
const exInfo = id => EXERCISES[id] || S.custom[id] || ['未知動作', '', [], [], 0];
const exName = id => S.set.en && exEn(id) || exInfo(id)[0];
const isCardio = id => CARDIO.includes(id), timed = id => isCardio(id) || (S.set.col[id] ? S.set.col[id] === 'd' : TIMED.includes(id));
const distU = () => S.set.dist, distV = km => Math.round((distU() === 'mi' ? km / 1.609344 : km) * 100) / 100;
const more2 = o => ({ ...(o.d != null ? { d: o.d } : {}), ...(o.km != null ? { km: o.km } : {}), ...(o.wu ? { wu: 1 } : {}) });
const work1 = L => L.filter(s => !s.wu);   // without warm-up sets
const setTxt = (o, e = o.ex || o.it.ex) => (o.wu ? '熱身 ' : '') + setTx(o, e), setTx = (o, e) => isCardio(e) ? `${o.km ? `${distV(o.km)} ${distU()}，` : ''}${mmss(o.d ?? 30)}` : !o.r || o.it && timed(e) ? `${wTxt(o.w)} × ${mmss(o.d ?? 30)}` : `${wTxt(o.w)} × ${o.r}`;
const allEx = () => [...Object.keys(EXERCISES), ...Object.keys(S.custom).filter(k => !S.set.hide.includes(k))];
const toKg = w => w.u === 'kg' ? w.v : w.v / LB;
const disp = w => w.u === S.unit ? w.v : Math.round((S.unit === 'lb' ? w.v * LB : w.v / LB) * 10) / 10;
const wTxt = w => w.v ? `${disp(w)} ${S.unit}` : '自重';
const inc = () => S.unit === 'kg' ? 2.5 : 5;
const volTxt = kg => Math.round(S.unit === 'kg' ? kg : kg * LB).toLocaleString();
const stepW = (w, d) => { const c = disp(w), i = inc(); return { v: Math.max(0, d > 0 ? Math.floor(c / i + 1e-6) * i + i : Math.ceil(c / i - 1e-6) * i - i), u: S.unit }; };
// Calories: MET x 3.5 x body weight / 200 x minutes. MET rises with effort (3.5 moderate to 6 vigorous).
function kcal(min, rpe, kg) { return Math.round((rpe <= 5 ? 3.5 : rpe <= 7 ? 5 : 6) * 3.5 * kg / 200 * min); }
const vol = h => work1(h.sets).reduce((a, s) => a + toKg(s.w) * s.r, 0);
const e1rm = s => s.r && !s.wu ? toKg(s.w) * (1 + s.r / 30) : 0;
// Kept only while one page is being drawn, so it can never be out of date.
let memos = null; const memo = (k, f) => { if (!memos) return f(); if (!memos.has(k)) memos.set(k, f()); return memos.get(k); };
const lastSet = ex => { for (let i = S.hist.length - 1; i >= 0; i--) { const s = S.hist[i].sets.filter(x => x.ex === ex && !x.wu); if (s.length) return s[0]; } return null; };
// Every working set of the last time, with equal weights joined: 60 kg × 8、8、7
const lastTxt = ex => { for (let i = S.hist.length - 1; i >= 0; i--) { const L = S.hist[i].sets.filter(x => x.ex === ex && !x.wu); if (!L.length) continue; if (isCardio(ex) || L.some(s => !s.r)) return L.slice(0, 3).map(s => setTxt(s)).join('、') + (L.length > 3 ? '…' : ''); const G = []; for (const s of L) { const w = wTxt(s.w); if (G.at(-1)?.w === w) G.at(-1).r.push(s.r); else G.push({ w, r: [s.r] }); } return G.map(g => `${g.w} × ${g.r.join('、')}`).join('；'); } return ''; };
const bestE = ex => Math.max(0, ...S.hist.flatMap(h => h.sets.filter(s => s.ex === ex).map(e1rm)));

// Fatigue per muscle: sets weighted by role and effort, fading over time. S.fac holds each muscle's personal speed.
const TAU = 30;
function residual(m) {
  let f = 0; const now = Date.now();
  for (const h of S.hist) {
    const hrs = (now - h.at) / 36e5; if (hrs > 240) continue;
    let load = 0;
    for (const s of work1(h.sets)) { const e = exInfo(s.ex); load += e[2].includes(m) ? 1 : e[3].includes(m) ? .4 : 0; }
    f += load / 10 * h.rpe / 8 * Math.exp(-Math.max(0, hrs) / (TAU * (S.fac[m] || 1)));
  }
  return f;
}
const recovery = m => memo('r' + m, () => Math.round(100 * (1 - Math.min(.95, residual(m)))));
const hoursTo90 = m => { const f = residual(m); return f <= .1 ? 0 : Math.ceil(TAU * (S.fac[m] || 1) * Math.log(f / .1)); };
const weekSets = m => memo('w' + m, () => weekSets0(m));
function weekSets0(m) { const from = +daysAgo(6) - 18 * 36e5; let n = 0; for (const h of S.hist) if (h.at >= from) for (const s of work1(h.sets)) if (exInfo(s.ex)[2].includes(m)) n++; return n; }
const recovered = r => r >= 80 ? ['已恢復', 'var(--green)', '#26402a'] : r >= 50 ? ['恢復中', 'var(--orange)', '#49351f'] : ['疲勞', 'var(--red)', '#4a2925'];
const lastTrained = m => memo('l' + m, () => lastTrained0(m)), lastTrained0 = m => { for (let i = S.hist.length - 1; i >= 0; i--) if (S.hist[i].sets.some(s => exInfo(s.ex)[2].includes(m))) return Math.round((+daysAgo(0) - +new Date(S.hist[i].day + 'T18:00')) / 864e5); return null; };
const since = n => { const d = daysAgo(n - 1); d.setHours(0, 0, 0, 0); return +d; };
const inDays = n => S.hist.filter(h => h.at >= since(n));
const wdOff = d => (d.getDay() - S.set.w0 + 7) % 7, WD = () => Array.from({ length: 7 }, (_, i) => '日一二三四五六'[(i + +S.set.w0) % 7]);
const weekStart = d => { d = new Date(d); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - wdOff(d)); return +d; };
function streak() { const ok = w => { const g = goalFor(w); return weekVal(w, g.by) >= g.n; }, d = new Date(weekStart(Date.now())); let n = 0; if (!ok(+d)) d.setDate(d.getDate() - 7); while (ok(+d)) { n++; d.setDate(d.getDate() - 7); } return n; }
const hm = m => m >= 60 ? `${Math.floor(m / 60)} 時 ${m % 60} 分` : `${m} 分`;
const dayTxt = d => `${+d.slice(5, 7)} 月 ${+d.slice(8)} 日`;

const letters = i => String.fromCharCode(65 + i);
const kindTxt = b => b.items.length > 1 ? '超級組' : b.drop ? '遞減組' : '';
const skey = (s, it, st) => `${s}|${it.id}|${st}`;
// Every set can have its own weight and reps: b.ov[key] overrides the exercise's base values.
function steps(b) {
  const out = [];
  for (let s = 0; s < b.sets; s++) b.items.forEach((it, i) => {
    const n = b.drop && b.items.length === 1 && (b.drop.all || s === b.sets - 1) ? b.drop.n : 0, base = b.ov?.[skey(s, it, 0)] || {}, bw = base.w || it.w, br = base.r ?? it.r;
    for (let st = 0; st <= n; st++) {
      const key = skey(s, it, st), ov = b.ov?.[key] || {}, g = bw.u === 'kg' ? 2.5 : 5;
      out.push({ key, s, i, st, it, r: ov.r ?? br, d: ov.d ?? base.d ?? it.d, km: ov.km ?? base.km ?? it.km, w: ov.w || (st ? { v: Math.round(bw.v * (1 - b.drop.pct / 100) ** st / g) * g, u: bw.u } : bw), done: b.done?.[key], rest: ov.rest, wu: st ? 0 : ov.wu ? 1 : 0 });
    }
  });
  return out;
}
// A short tone when a rest ends. The first call, on a tap, unlocks sound in the browser.
let ac; const tone = n => { if (!S.set.snd) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .28; o.frequency.value = i === n - 1 ? 1175 : 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .24); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .25); } } catch { } };
const cur = b => steps(b).find(x => !x.done), blockDone = b => !cur(b);
const active = () => { const W = S.W; if (!W?.blocks.length) return null; const n = W.blocks.length; for (let i = 0; i < n; i++) { const k = (W.b + i) % n, c = cur(W.blocks[k]); if (c) return { k, c, b: W.blocks[k] }; } return null; };
const strip = bs => bs.map(b => [b.rest, b.items.length > 1 ? null : b.drop, steps(b).map(x => [x.it.ex, x.w, x.r, x.d, x.km, x.wu])]);
const blkList = c => c === 'w' ? S.W.blocks : c === 'h' ? S.rec.blocks : S.edit.blocks;
const doneSets = () => S.W.blocks.flatMap((b, bi) => steps(b).filter(x => x.done).map(x => ({ ex: x.done.ex, w: x.done.w, r: x.done.r, ...more2(x.done), b: bi, i: x.i, ...(x.done.rest != null ? { rest: x.done.rest } : {}) })));
// A saved workout is a flat list of sets; b = block, i = place in a superset. Older records have neither.
function groups(h) {
  const m = new Map(); for (const s of h.sets) { const k = s.b ?? s.ex; m.set(k, [...(m.get(k) || []), s]); }
  return [...m.values()].flatMap(L => { const by = new Map(); for (const s of L) by.set(s.ex, [...(by.get(s.ex) || []), s]); const c = [...by.values()], sup = c.length > 1 && new Set(L.map(s => s.i)).size === c.length && c.every(x => x.length === c[0].length); return sup ? [{ sup, ex: [...by] }] : [...by].map(e => ({ sup: false, ex: [e] })); });
}
const recBlocks = h => groups(h).map(g => { const b = newBlock(g.ex.map(([ex, L]) => ({ id: uid(), ex, w: { ...L[0].w }, r: L[0].r })), g.ex[0][1].length); b.ov = {}; g.ex.forEach(([, L], i) => L.forEach((s, n) => { b.ov[skey(n, b.items[i], 0)] = { w: { ...s.w }, r: s.r, ...more2(s), ...(s.rest != null ? { rest: s.rest } : {}) }; })); return b; });
const recSets = () => S.rec.blocks.flatMap((b, bi) => steps(b).map(x => ({ ex: x.it.ex, w: x.w, r: S.rec.fresh && timed(x.it.ex) ? 0 : x.r, ...more2(x), b: bi, i: x.i, ...(x.rest != null ? { rest: x.rest } : {}) })));
const isPR = (h, ex) => { let was = 0; for (const o of S.hist) if (o.at < h.at) for (const s of o.sets) if (s.ex === ex) was = Math.max(was, e1rm(s)); return was > 0 && Math.max(...h.sets.filter(s => s.ex === ex).map(e1rm)) > was + .01; };
const when = at => { const d = new Date(at), k = ymd(d), t = `${d.getHours() < 12 ? '上午' : '下午'} ${d.getHours() % 12 || 12}:${pad(d.getMinutes())}`; return `${k === ymd(new Date()) ? '今天' : k === ymd(daysAgo(1)) ? '昨天' : `${d.getFullYear()} 年 ${dayTxt(k)}`} ${t}`; };
const ago = at => { const n = Math.round((+daysAgo(0) - new Date(at).setHours(18, 0, 0, 0)) / 864e5); return n < 1 ? '今天' : n < 7 ? `${n} 天前` : n < 60 ? `${Math.floor(n / 7)} 週前` : `${Math.floor(n / 30)} 個月前`; };
const RT = ['', '極輕鬆', '很輕鬆', '輕鬆', '稍輕鬆', '適中', '中等', '困難', '很困難', '極困難', '力竭'];
const tplMus = t => [...new Set(t.blocks.flatMap(b => b.items.flatMap(i => exInfo(i.ex)[2])))], tplRec = t => { const m = tplMus(t); return m.length ? Math.round(m.reduce((a, x) => a + recovery(x), 0) / m.length) : 100; };
const tplLast = t => memo('t' + t.id, () => tplLast0(t)), tplLast0 = t => Math.max(0, ...S.hist.filter(h => h.tpl === t.id).map(h => h.at));
const cleanBlocks = bs => clone(bs).map(({ done, ...b }) => b);

// Learning: how often this person replaced one exercise by another.
const learned = (a, b) => (S.learn[a]?.[b]?.habit || 0) + (S.learn[a]?.[b]?.wrong || 0);
function rank(ex) { const p = exInfo(ex)[2]; return allEx().filter(id => id !== ex && isCardio(id) === isCardio(ex) && !S.set.no.includes(id) && (learned(ex, id) || exInfo(id)[2].some(m => p.includes(m)))).sort((a, b) => learned(ex, b) - learned(ex, a)); }
// Automatic plan: the most recovered muscles with the fewest sets this week, using this person's usual exercise.
const MAIN = ['chest', 'upperBack', 'quadriceps', 'hamstring', 'deltoids', 'gluteal', 'triceps', 'biceps', 'calves', 'abs'];
const usual = (m, not = []) => { const n = {}; for (const h of S.hist) for (const s of h.sets) n[s.ex] = (n[s.ex] || 0) + 1; const off = S.set.gyms.find(g => g.id === S.set.gym)?.off || [], bad = S.set.avoid; return allEx().filter(e => exInfo(e)[2].includes(m) && !isCardio(e) && !S.set.no.includes(e) && !off.includes(exInfo(e)[1]) && ![...exInfo(e)[2], ...exInfo(e)[3]].some(x => bad.includes(x)) && !not.includes(e) && exInfo(e)[2].every(x => x === m || recovery(x) >= 80)).sort((a, b) => (n[b] || 0) - (n[a] || 0))[0]; };
const ready = () => MAIN.filter(m => !S.set.avoid.includes(m)).map(m => [m, recovery(m), weekSets(m)]).sort((a, b) => (b[1] >= 80) - (a[1] >= 80) || a[2] - b[2] || b[1] - a[1]);
function autoBlocks() { const used = [], { p, n } = plan(); for (const [m] of ready()) { if (used.length === n) break; const e = usual(m, used); if (e) used.push(e); } return used.map(e => newBlock([p ? aimFor(itemFor(e), p[1]) : itemFor(e)], p ? p[0] : 3, p ? p[2] : 90)); }
const aimFor = (it, r) => { if (timed(it.ex)) return it; if (it.w.v) { const g = it.w.u === 'kg' ? 2.5 : 5; it.w = { v: Math.max(g, Math.floor(it.w.v * (1 + it.r / 30) / (1 + r / 30) / g) * g), u: it.w.u }; } it.r = r; return it; };
const itemFor = ex => { const l = lastSet(ex), it = newItem(ex, exInfo(ex)[4] || 0, l?.r || 10); if (l) it.w = { ...l.w }; if (timed(ex)) { it.d = l?.d ?? (isCardio(ex) ? 1200 : 30); if (isCardio(ex)) it.km = l?.km ?? 3; } return it; };

/* ---------- pieces ---------- */
const I = {
  gym: '<path class="f" d="M2 9.5A1.5 1.5 0 013.5 8h2A1.5 1.5 0 017 9.5V11h10V9.5A1.5 1.5 0 0118.5 8h2A1.5 1.5 0 0122 9.5v5a1.5 1.5 0 01-1.5 1.5h-2a1.5 1.5 0 01-1.5-1.5V13H7v1.5A1.5 1.5 0 015.5 16h-2A1.5 1.5 0 012 14.5z"/>',
  home: '<path class="f" fill-rule="evenodd" d="M7 2h10a3 3 0 013 3v14a3 3 0 01-3 3H7a3 3 0 01-3-3V5a3 3 0 013-3zm1 4v4h8V6zm0 7v1.8h6V13z"/>', trend: '<path class="f" d="M3 14h3.5v4H3zM8 11h3.5v7H8zM13 7h3.5v11H13zM18 3h3.5v15H18zM2.5 20h19.5v2H2.5z"/>',
  me: '<path class="f" fill-rule="evenodd" d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 4a3.3 3.3 0 110 6.6A3.3 3.3 0 0112 6zm0 8c3 0 5 1.3 6 3a8 8 0 01-12 0c1-1.7 3-3 6-3z"/>', star: '<path class="f" d="M12 2c.8 6.2 3.8 9.2 10 10-6.2.8-9.2 3.8-10 10-.8-6.2-3.8-9.2-10-10 6.2-.8 9.2-3.8 10-10z"/>',
  lift: '<circle class="f" cx="12" cy="4.5" r="2.3"/><path d="M3 11h18M4.5 8.5v5M19.5 8.5v5M9.5 11v-2.5h5V11M10 12v4l-2 5M14 12v4l2 5" stroke-width="2"/>', back: '<path d="M15 5l-7 7 7 7" stroke-width="3"/>', share: '<path d="M12 15V3M8 6.5L12 3l4 3.5M7 10H5v11h14V10h-2"/>', text: '<path d="M4 6h16M4 11h16M4 16h10"/>', pic: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle class="f" cx="8.5" cy="9.5" r="1.6"/><path d="M4 18l5-5 4 3 3-3 5 4"/>', lock: '<rect class="f" x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3"/>', pulse: '<path d="M3 13h4l3-9 4 16 3-9h4"/>', cup: '<path class="f" d="M7 3h10v2h4v3c0 2.5-2 4-4.5 4A5 5 0 0113 14.5V18h3v3H8v-3h3v-3.5A5 5 0 017.5 12C5 12 3 10.5 3 8V5h4z"/>', sort: '<path d="M8 19V5M4 9l4-4 4 4M16 5v14M12 15l4 4 4-4"/>', tune: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', heart: '<path class="f" d="M12 21C5 16 2 12.5 2 8.5A5 5 0 0112 6a5 5 0 0110 2.5C22 12.5 19 16 12 21z"/>',
  gear: '<path fill-rule="evenodd" d="M12 3.2l1.6 0 .6 2.3 1.9.8 2-1.2 2.3 2.3-1.2 2 .8 1.9 2.3.6v3.2l-2.3.6-.8 1.9 1.2 2-2.3 2.3-2-1.2-1.9.8-.6 2.3h-3.2l-.6-2.3-1.9-.8-2 1.2-2.3-2.3 1.2-2-.8-1.9-2.3-.6v-3.2l2.3-.6.8-1.9-1.2-2 2.3-2.3 2 1.2 1.9-.8.6-2.3z" transform="translate(1.6 .6) scale(.86)" stroke-width="2.3"/><circle cx="12" cy="12" r="3"/>', fav0: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>', fav1: '<path class="f" d="M12 2.5l3 6 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.9 3.1L7.2 14 2.5 9.4 9 8.5z"/>', medal: '<path d="M8 3l2.5 6M16 3l-2.5 6"/><circle cx="12" cy="15" r="6"/><path class="f" d="M12 11.5l1 2.3 2.4.2-1.8 1.6.5 2.4-2.1-1.3-2.1 1.3.5-2.4L8.600 14l2.400-.2z"/>', watch: '<rect x="6" y="6.500" width="12" height="11" rx="3.500"/><path d="M8.500 6V3h7v3M8.500 18v3h7v-3M12 10v2.500h2"/>', house: '<path d="M3 21V9h5M21 21V9h-5M8 21V4h8v17M2 21h20M11 8h2M11 12h2M12 21v-4"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.500 3.500 3.500 14.500 0 18M12 3c-3.500 3.500-3.500 14.500 0 18"/>', ruler: '<rect x="2" y="8" width="20" height="8" rx="2"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>', hist: '<path d="M4 12a8 8 0 108-8 8 8 0 00-7 4M4 4v4h4M12 8v4l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>', down: '<path d="M5 9l7 7 7-7"/>', next: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', tick: '<path d="M5 13l4.5 5L19 6"/>', minus: '<path d="M6 12h12"/>', undo: '<path d="M4 9h10a6 6 0 010 12H8M8 5L4 9l4 4"/>', grip: '<path d="M5 9h14M5 15h14"/>',
  flag: '<path d="M5 22V3"/><path class="f" d="M5 3h15l-3 5.5L20 14H5z"/>', cal: '<rect x="3" y="4" width="18" height="17" rx="4"/><path d="M3 9.5h18M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>', find: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  clip: '<path class="f" fill-rule="evenodd" d="M9 2h6v2h2a3 3 0 013 3v12a3 3 0 01-3 3H7a3 3 0 01-3-3V7a3 3 0 013-3h2zm-1 8v1.8h8V10zm0 4v1.8h6V14z"/>', bolt: '<path class="f" d="M13 2L5 14h6l-1 8 9-13h-6z"/>', fire: '<path class="f" d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 1.5-4 2-6 1 .5 2 1.5 2 3 1.5-2 2-5 2-9z"/>',
  rep: '<path d="M4 11V9a3 3 0 013-3h12l-3-3M20 13v2a3 3 0 01-3 3H5l3 3"/>', kg: '<path class="f" d="M12 2a3.5 3.5 0 013.3 5H18l3 14H3L6 7h2.7A3.5 3.5 0 0112 2z"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', scale: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 9a6 6 0 018 0l-3 3h-2z"/>', brain: '<path d="M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', save: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const btn = (a, t, c = '', x = '') => `<button class="${c}" data-a="${a}" ${x}>${t}</button>`;
const rb = (a, i, l) => btn(a, ic(i), 'rb', `aria-label="${l}"`);
const seg = (a, opts, v) => `<div class="seg">${opts.map(([k, t]) => btn(`${a}:${k}`, t, '', `aria-pressed="${k === v}"`)).join('')}</div>`;
const rangeSel = (k, v) => `<select id="rs-${k}" data-c="range:${k}" aria-label="時間範圍">${[[7, '過往 7 天'], [28, '過往 4 週'], [84, '過往 12 週']].map(([n, t]) => `<option value="${n}" ${n === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const field = (id, v, a, l, x = 'inputmode="decimal"') => `<label>${l}<input id="${id}" data-c="${a}" ${x} value="${esc(v)}"></label>`;

const defs = document.getElementById('defs'), crops = {};
defs.innerHTML = Object.entries(BODY).map(([side, o]) => Object.entries(o).map(([m, d]) => `<path id="${side}-${m}" d="${d}"/>`).join('') + `<g id="${side}-all">${Object.keys(o).map(m => `<use href="#${side}-${m}"/>`).join('')}</g>`).join('');
for (const m of Object.keys(MUSCLES)) { const side = BODY.front[m] && !['triceps', 'trapezius', 'calves'].includes(m) ? 'front' : 'back', b = document.getElementById(`${side}-${m}`).getBBox(), z = Math.max(b.width, b.height) * 1.25 + 60; crops[m] = [side, `${b.x + b.width / 2 - z / 2} ${b.y + b.height / 2 - z / 2} ${z} ${z}`]; }
// Body drawings are long vector paths. Drawing them again on every scroll is slow, so each distinct one is turned into a
// picture once, first as SVG and then, when the phone is idle, as a bitmap.
const pics = new Map(), todo = []; let drawing = false;
function pic(key, w, h, make) {
  let p = pics.get(key); if (!p) { p = { url: URL.createObjectURL(new Blob([make()], { type: 'image/svg+xml' })), w, h, key }; pics.set(key, p); todo.push(p); if (!drawing) { drawing = true; setTimeout(raster, 900); } }
  return p;
}
function raster() {
  const p = todo.shift(); if (!p) { drawing = false; return; } const im = new Image(), next = () => setTimeout(raster, 30);
  im.onload = () => { try { const c = document.createElement('canvas'); c.width = p.w; c.height = p.h; c.getContext('2d').drawImage(im, 0, 0, p.w, p.h); c.toBlob(b => { if (b) { const old = p.url; p.url = URL.createObjectURL(b); document.querySelectorAll('img[data-pic]').forEach(e => { if (e.src === old) e.src = p.url; }); setTimeout(() => URL.revokeObjectURL(old), 4000); } next(); }); } catch { next(); } }; im.onerror = next; im.src = p.url;
}
const svgOf = (side, box, w, h, fill, stroke, sw) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}"><g stroke="${stroke}" stroke-width="${sw}">${Object.entries(BODY[side]).map(([m, d]) => `<path d="${d}" fill="${fill(m)}"/>`).join('')}</g></svg>`;
const img = (p, c, x = '') => `<img class="${c}" src="${p.url}" data-pic alt="" draggable="false" decoding="async"${x}>`;
const thumb = (ex, c = '') => { const P = exInfo(ex)[2], m = P[0] || 'chest', [side, box] = crops[m], n = c === 'hero' ? 900 : 180; return img(pic(`${n}|${m}|${P}`, n, n, () => svgOf(side, box, n, n, k => P.includes(k) ? '#4f9a3c' : '#aaa9a7', '#dcdcdc', 4)), `th ${c}`); };
function bodies(fill, label) {
  if (!label) return `<div class="bodies">${[['front', 0], ['back', 724]].map(([side, x]) => { const f = m => fill(MUSCLES[m] ? m : ''), k = Object.keys(BODY[side]).map(f).join(); return img(pic(side + k, 330, 606, () => svgOf(side, `${x} 90 724 1330`, 330, 606, f, '#59595c', 3)), 'bdy'); }).join('')}</div>`;
  const one = (side, x) => `<svg viewBox="${x} 90 724 1330" ${label ? 'role="group"' : 'aria-hidden="true"'}>${Object.keys(BODY[side]).map(m => { const u = `<use href="#${side}-${m}" fill="${MUSCLES[m] ? fill(m) : fill('')}"/>`; return MUSCLES[m] && label ? `<g class="m ${ui.muscle === m ? 'on' : ''}" data-a="muscle:${m}" role="button" tabindex="0" aria-label="${MUSCLES[m]} ${label(m)}">${u}</g>` : u; }).join('')}</svg>`;
  return `<div class="bodies">${one('front', 0)}${one('back', 724)}</div>`;
}
const scale = (a, b) => `<div class="scale">${a} ${[0, 1, 2, 3, 4].map(i => `<i style="background:var(--h${i})"></i>`).join('')} ${b}</div>`;
const recLevel = m => { const r = recovery(m); return r >= 90 ? 0 : r >= 75 ? 1 : r >= 55 ? 2 : r >= 35 ? 3 : 4; };
const setLevel = m => { const n = weekSets(m); return n === 0 ? 0 : n < 5 ? 1 : n < 9 ? 2 : n < 14 ? 3 : 4; };
const head = (t, l = '', r = '', on = '') => `<header class="hd">${l || '<span style="width:44px"></span>'}<b class="${on}">${t}</b>${r || '<span style="width:44px"></span>'}</header>`;

/* ---------- tab 1: gym ---------- */
const gauges = () => MAIN.concat('forearm', 'lowerBack').map(m => [m, recovery(m)]).sort((a, b) => (lastTrained(a[0]) == null) - (lastTrained(b[0]) == null) || b[1] - a[1]);
function gym() {
  const G = gauges(), d = new Date(), t0 = ymd(d), ask = [...G].reverse().find(([m, r]) => r < 90 && S.asked[m] !== t0)?.[0];
  const mon = weekStart(d), week = Array.from({ length: 7 }, (_, i) => { const x = new Date(mon); x.setDate(x.getDate() + i); return x; }), hit = new Set(S.hist.map(h => h.day));
  ui.g = clamp(ui.g, 0, G.length - 1);
  return `${head('健身運動', '', rb('cal', 'cal', '日曆') + rb('sheet:plus', ui.sheet?.k === 'plus' ? 'x' : 'plus', '新增'))}<div class="scr" id="gym" style="--glow:${recovered(G[ui.g][1])[2]}"><h1 class="ttl">健身運動</h1>
  <div class="car" id="car" tabindex="0" aria-label="各部位恢復程度">${G.map(([m, r]) => { const [t, c] = recovered(r), l = lastTrained(m), a = 'cx="100" cy="100" r="85" fill="none" stroke-width="14" stroke-linecap="round" pathLength="360" transform="rotate(131 100 100)"'; return `<div class="ga"><section><svg viewBox="0 0 200 172" aria-hidden="true"><circle ${a} stroke="#38383a" stroke-dasharray="278 360"/><circle ${a} stroke="${c}" stroke-dasharray="${2.78 * r} 360"/></svg><div><strong>${MUSCLES[m]}</strong><span class="n">${r}%</span><em style="color:${c}">${t}</em><p>${l == null ? '還沒有練過' : l === 0 ? '今天練過' : `${l} 天前練過`}</p></div></section></div>`; }).join('')}</div>
  <div class="dots" id="dots">${G.map((_, i) => `<i class="${i === ui.g ? 'on' : ''}"></i>`).join('')}</div>
  ${ask ? `<div class="ban"><b>${MUSCLES[ask]}還痠嗎？</b><p class="sub">你的回答會調整這個部位的恢復速度。</p><div class="wrap">${btn(`sore:${ask}:0`, '不痠', 'pill sm')}${btn(`sore:${ask}:1`, '有一點', 'pill sm')}${btn(`sore:${ask}:2`, '很痠', 'pill sm')}</div></div>` : ''}
  <div class="two" style="margin-bottom:22px">${btn('blank', '空白訓練', 'pill w')}${btn('auto', ic('star') + '自動安排', 'pill pu')}</div>
  <section class="card">${btn('cal', `<h2 class="g">我的一星期</h2>${ic('next')}`, 'li', 'style="border:0;padding:0;min-height:44px"')}<div class="wkd">${week.map((x, i) => `<div class="${hit.has(ymd(x)) ? 'hit' : ''} ${ymd(x) === t0 ? 'now' : ''}"><i>${hit.has(ymd(x)) ? ic('lift') : x.getDate()}</i>週${WD()[i]}</div>`).join('')}</div>
  <div class="stat">${btn('go:wkg', `<span class="tan">${ic('bolt')}</span><span><span class="n">${streak()}</span> <span class="sub">星期<br>目前連續情況</span></span>`, 'row')}${btn('sheet:score', `<svg class="sr" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" pathLength="100"/><circle cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${score().t} 100" class="v"/></svg><span><span class="n">${score().t}</span> <span class="sub">/ 100<br>分</span></span>`, 'row')}</div></section>
  <div class="sec"><h2>我的範本</h2>${btn('tpls', '檢視全部', 'txt')}</div><div class="hs">${[...S.tpls].sort((a, b) => tplRec(b) - tplRec(a)).map(tplCard).join('') || '<p class="sub">還沒有範本。按右上角的加號新增。</p>'}</div><p class="sub" style="padding:14px 4px 0">恢復程度是估算值，僅供參考。</p></div>`;
}
const tplMin = t => Math.max(5, Math.round(t.blocks.reduce((a, b) => a + steps(b).reduce((x, y) => x + (timed(y.it.ex) ? y.d ?? 30 : 40), 0) + b.sets * b.rest, 0) / 300) * 5);
const tplCard = t => { const r = tplRec(t), M = tplMus(t), f = t.blocks[0]?.items[0], n = tplMin(t); return btn('tpl:' + t.id, `<span class="im">${f ? hero(f.ex) : '<span class="th hero"></span>'}<span class="bd2" ${r >= 80 ? '' : 'style="background:#5a4a35"'}>${ic('heart')}${r >= 80 ? '符合' : `恢復 ${r}%`}</span></span><b>${esc(t.name)}</b><span class="sub">${M.slice(0, 2).map(m => MUSCLES[m]).join('、')}${M.length > 2 ? `，及 ${M.length - 2} 個部位` : ''}</span><span class="tg1">約 ${hm(n)}</span>`, 'hc'); };
const tplRows = L => L.map(t => { const r = tplRec(t), l = tplLast(t), first = t.blocks[0]?.items[0]; return btn('tpl:' + t.id, `${first ? thumb(first.ex) : '<span class="th"></span>'}<span class="g"><b>${esc(t.name)}</b><br><span class="sub">${l ? `上次：${ago(l)}` : '還沒練過'}</span></span><span class="bdg" style="color:${recovered(r)[1]}" aria-label="恢復程度 ${r}%">${r}% ${ic('heart')}</span>`, 'rowc'); }).join('') || '<p class="sub" style="padding:14px 4px">沒有符合的範本。</p>';

/* ---------- pages opened from the tabs ---------- */
const SORT = { new: ['最近練過', (a, b) => tplLast(b) - tplLast(a)], old: ['最久沒練', (a, b) => tplLast(a) - tplLast(b)], rec: ['恢復程度最高', (a, b) => tplRec(b) - tplRec(a)], name: ['名稱', (a, b) => a.name.localeCompare(b.name, 'zh-Hant')] };
const tplList = () => tplRows(S.tpls.filter(t => (!ui.tq || (t.name + t.blocks.flatMap(b => b.items.map(i => exName(i.ex))).join()).toLowerCase().includes(ui.tq.toLowerCase())) && (!ui.tm || tplMus(t).includes(ui.tm)) && (!ui.tt || (t.tags || []).includes(ui.tt))).sort(SORT[ui.ts][1]));
const tpls = () => `${head('已儲存的範本', rb('back', 'back', '返回'), rb('newtpl', 'plus', '新增範本').replace('"rb"', '"rb blue"'), 'on')}<div class="scr"><label class="find">${ic('find')}<input id="tq" placeholder="搜尋" aria-label="搜尋範本" value="${esc(ui.tq)}"></label>
  <div class="row" style="margin:8px 0 14px;gap:7px">${btn('sheet:tagf', ic('tune') + (ui.tt ? esc(ui.tt) : '依標籤篩選'), 'pill sm g')}${btn('sheet:musf', ic('gym') + (ui.tm ? MUSCLES[ui.tm] : '所有肌肉群組'), 'pill sm g')}${rb('sheet:sortf', 'sort', `排序：${SORT[ui.ts][0]}`)}</div><div id="tlist">${tplList()}</div></div>`;
function cal() {
  const by = {}; for (const h of S.hist) by[h.day] = (by[h.day] || 0) + 1;
  const now = new Date(), two = new Date(now.getFullYear() - 2, now.getMonth(), 1), a = new Date(Math.min(+two, ...S.hist.map(h => h.at))), n = (now.getFullYear() - a.getFullYear()) * 12 + now.getMonth() - a.getMonth() + 4, t0 = ymd(now);
  return `${head('日曆', rb('back', 'back', '返回'), '', 'on')}<div class="scr" id="cal">${Array.from({ length: n }, (_, i) => { const d = new Date(a.getFullYear(), a.getMonth() + i, 1), m = ymd(d).slice(0, 7), days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return `<section ${m === t0.slice(0, 7) ? 'id="mnow"' : ''}><h2>${d.getFullYear()} 年 ${d.getMonth() + 1} 月</h2><div class="mon">${WD().map(x => `<span>週${x}</span>`).join('')}${'<i></i>'.repeat(wdOff(d))}${Array.from({ length: days }, (_, j) => { const k = `${m}-${pad(j + 1)}`; return by[k] ? btn('dayw:' + k, ic('lift'), 'hit', `aria-label="${dayTxt(k)}，${by[k]} 次訓練"`) : `<b class="${k === t0 ? 'now' : ''}">${j + 1}</b>`; }).join('')}</div></section>`; }).join('')}</div>`;
}
const RCOL = ['#5fcad6', '#c44de8', '#6cc4fa', '#3f8cf4', '#f0a04b', '#7ed07f'];
const recOf = () => S.hist.find(h => h.id === ui.nav.at(-1)?.id);
function wo() {
  const h = recOf(); if (!h) return `${head('健身運動', rb('back', 'back', '返回'), '', 'on')}<div class="scr"><p class="sub">這筆紀錄已刪除。</p></div>`;
  const G = groups(h), n = S.name || '我', ms = {}, ns = {}; for (const s of h.sets) { exInfo(s.ex)[2].forEach(m => ms[m] = (ms[m] || 0) + 1); exInfo(s.ex)[3].forEach(m => ns[m] = 1); }
  const P = Object.keys(ms).sort((a, b) => ms[b] - ms[a]), Q = Object.keys(ns).filter(m => !ms[m]), rests = h.sets.filter(s => s.rest != null), avg = rests.length ? Math.round(rests.reduce((a, s) => a + s.rest, 0) / rests.length) : 0;
  const row = (e, L) => { const on = ui.open['x' + e], tm = timed(e), cd = isCardio(e); return `<section class="xr" data-k="x${e}"><div class="rowc">${btn('ex:' + e, `${thumb(e)}<span class="g"><b>${esc(exName(e))}</b><br><span class="sub">${work1(L).length} 組${work1(L).length < L.length ? `，${L.length - work1(L).length} 組熱身` : ''}</span></span>${isPR(h, e) ? `<span class="tan" role="img" aria-label="個人新紀錄">${ic('cup')}</span>` : ''}`, 'row g', 'style="text-align:left;gap:13px"')}${btn('fold1:x' + e, ic(on ? 'down' : 'next'), 'cv', `aria-expanded="${!!on}" aria-label="${on ? '收起' : '展開'}${esc(exName(e))}的每一組"`)}</div>${on ? `<div class="rt"><span>組</span><span>休息</span>${colBtn(e)}<span>${cd ? distU() : S.unit}</span>${L.map((s, i) => `<b>${s.wu ? '熱' : work1(L.slice(0, i + 1)).length}</b><b>${s.rest != null ? mmss(s.rest) : '-'}</b><b>${tm ? s.d != null ? mmss(s.d) : '-' : s.r || '-'}</b><b>${cd ? s.km ? distV(s.km) : '-' : disp(s.w)}</b>`).join('')}</div>` : ''}</section>`; };
  return `${head('健身運動', rb('back', 'back', '返回'), rb('share', 'share', '分享') + rb('hmenu:' + h.id, 'more', '更多選項'), 'on')}<div class="scr"><div class="row" style="margin-top:10px"><span class="av">${esc([...n][0])}</span><div><b>${esc(n)}</b><div class="sub row" style="gap:5px">${ic('lift').replace('class="i"', 'class="i xs"')}${when(h.at)}</div></div></div>
  <h2 style="font-size:23px;margin:20px 2px 14px">${esc(h.name)}</h2>${h.desc ? `<p style="margin:0 2px 14px;white-space:pre-wrap">${esc(h.desc)}</p>` : ''}${h.pic ? `<img src="${esc(h.pic)}" alt="訓練照片" class="pic">` : ''}
  <div class="wrap">${h.desc ? '' : btn('woedit', ic('text') + '加入說明', 'pill sm')}${h.pic ? '' : btn('woedit', ic('pic') + '新增圖片', 'pill sm')}</div>
  <div class="tri pl"><div><span>總計時間</span><b class="n">${hm(h.min)}</b></div><div><span>重量</span><b class="n">${volTxt(vol(h))} ${S.unit}</b></div><div><span>卡路里（估計）</span><b class="n">${h.kcal} 大卡</b></div></div>
  <span class="rp">${ic('pulse')}RPE：${RT[h.rpe]} (${h.rpe})</span>${h.note ? `<p class="sub" style="margin:14px 2px 0;white-space:pre-wrap"><b>私人筆記：</b>${esc(h.note)}</p>` : ''}
  <div class="sec"><h2>健身記錄</h2>${btn('wosets', '編輯', 'txt', 'style="color:var(--sub)"')}</div>${G.map(g => g.sup ? `<section class="supc"><p>${ic('rep')}<b>超級組</b></p>${g.ex.map(x => row(...x)).join('')}</section>` : row(...g.ex[0])).join('')}
  <div class="sec"><h2>詳情</h2></div><section class="card mus" style="background:var(--card)"><div><b>主要</b>${P.map(m => `<span class="chip">${MUSCLES[m]}</span>`).join('')}${Q.length ? `<b>次要</b>${Q.map(m => `<span class="chip">${MUSCLES[m]}</span>`).join('')}` : ''}</div>${bodies(m => ms[m] ? '#c9c9cb' : ns[m] ? '#707074' : '#2b2b2b')}</section>
  ${hrLoad(h) || hrCard(h)}
  <section class="card"><h2>休息時間</h2>${rests.length ? `<p class="sub" style="margin-top:12px">平均休息時間</p><p class="n big">${Math.floor(avg / 60)} 分 ${avg % 60} 秒</p><svg class="ch" id="rests" height="210" role="img" aria-label="每組休息時間"></svg><div class="lg">${[...new Set(rests.map(s => s.ex))].map((e, i) => `<span><i style="background:${RCOL[i % 6]}"></i>${esc(exName(e))}</span>`).join('')}</div>` : '<p class="sub">這筆紀錄沒有休息時間。</p>'}</section></div>`;
}
function drawRests() {
  const svg = document.getElementById('rests'), h0 = recOf(); if (!svg || !h0) return; const L = h0.sets.filter(s => s.rest != null), ex = [...new Set(L.map(s => s.ex))], w = svg.clientWidth, h = 210, r = 40, b = 28, mx = Math.max(2, Math.ceil(Math.max(...L.map(s => s.rest)) / 120) * 2), bw = (w - r) / L.length, Y = m => h - b - m / mx * (h - b - 8);
  svg.innerHTML = [0, mx / 2, mx].map(v => `<path d="M0 ${Y(v)}H${w - r}" stroke="#5a5a5c"/><text x="${w - r + 7}" y="${Y(v) + 5}">${v}m</text>`).join('') + L.map((s, i) => `<path d="M${i * bw + bw * .15} ${h - b}V${Y(s.rest / 60) + 3}q0-3 3-3h${Math.max(0, bw * .7 - 6)}q3 0 3 3V${h - b}z" fill="${RCOL[ex.indexOf(s.ex) % 6]}"><title>${esc(exName(s.ex))} ${mmss(s.rest)}</title></path>`).join('') + `<text x="${(w - r) / 2}" y="${h - 6}" text-anchor="middle">組</text>`;
}
const colBtn = e => isCardio(e) ? '<span>時間長度</span>' : btn('col:' + e, (timed(e) ? '時間長度' : '次數') + ic('down'), 'colb', `aria-label="欄位：${timed(e) ? '時間長度' : '次數'}"`);
const area = (id, i, v, ph) => `<label class="ta">${ic(i)}<textarea id="${id}" placeholder="${ph}" aria-label="${ph}" maxlength="1000">${esc(v || '')}</textarea></label>`;
function woedit() {
  const e = S.rec, d = new Date(e.at), n = e.blocks.reduce((a, b) => a + b.sets * b.items.length, 0);
  return `${head(e.fresh ? '記錄過往的健身運動' : `${d.getFullYear()} 年 ${dayTxt(ymd(d))}星期${'日一二三四五六'[d.getDay()]}`, rb('recx', 'x', '取消'), rb('recok', 'tick', '儲存').replace('"rb"', '"rb bl"'), 'on')}<div class="scr" style="padding-bottom:40px">
  <label class="drop" ${e.pic ? `style="background-image:url(${esc(e.pic)})"` : ''}>${e.pic ? '' : ic('pic') + '<span class="sub">加入照片</span>'}<input type="file" id="pic" accept="image/*" aria-label="加入照片"></label>${e.pic ? btn('nopic', '移除照片', 'txt full') : ''}
  <p class="lab">健身運動概況</p><input id="rn" class="big1" maxlength="40" aria-label="名稱" value="${esc(e.name)}">${area('rd', 'text', e.desc, '加入說明…')}
  <p class="lab">時間</p>${list(fl('日期', `<input type="date" id="rday" data-c="recday" max="${ymd(new Date())}" value="${ymd(d)}">`) + fl('開始時間', `<input type="time" id="rtime" data-c="rectime" value="${pad(d.getHours())}:${pad(d.getMinutes())}">`) + fl('時間長度（分鐘）', `<input id="rmin" data-c="recmin" inputmode="numeric" value="${e.min}">`))}
  <p class="lab">私人筆記</p>${area('rp', 'lock', e.note, '新增個人備註…')}${btn('sheet:rpe', `${ic('pulse')}<span class="g">自覺用力程度</span><span class="sub">${e.rpe}</span>${ic('next')}`, 'rowc one')}
  <p class="lab">健身記錄</p>${btn('recsets', `${ic('lift')}<span class="g">運動</span><span class="sub">${e.blocks.reduce((a, b) => a + b.items.length, 0)} 項運動，${n} 組</span>${ic('next')}`, 'rowc one')}</div>`;
}
const wosets = () => `${head('編輯健身運動記錄', rb('setsx', 'x', '取消'), rb('setsok', 'tick', '完成').replace('"rb"', '"rb w"'), 'on')}<div class="scr" id="work">${S.rec.blocks.map((_, k) => blockCard('h', k)).join('') || '<p class="sub" style="text-align:center;padding:60px 20px">沒有動作了。按下方的加號加入。</p>'}</div><div class="fab">${btn('pick:h:new', ic('plus'), 'w pill', 'aria-label="加入動作"')}</div>`;

/* ---------- tab 2: home feed ---------- */
function home() {
  const L = [...S.hist].reverse();
  return `${head('主頁')}<div class="scr"><h1 class="ttl">主頁</h1>${btn('go:fit', `<span class="av">${esc([...(S.name || '我')][0])}</span><span class="g"><b>${esc(S.name || '我')}</b><br><span class="sub">身高 ${S.set.h ? `${S.set.h} 公分` : '未設定'}，體重 ${wTxt(S.bw)}</span></span>${ic('next')}`, 'rowc', 'aria-label="個人檔案"')}${L.slice(0, ui.feed).map(post).join('') || '<p class="sub">完成訓練後，紀錄會出現在這裡。</p>'}${L.length > ui.feed ? btn('more', '顯示更多', 'pill full', 'style="margin-top:14px"') : ''}</div>`;
}
function post(h) {
    const p = {}, q = {}; for (const s of h.sets) { exInfo(s.ex)[2].forEach(m => p[m] = (p[m] || 0) + 1); exInfo(s.ex)[3].forEach(m => q[m] = (q[m] || 0) + 1); }
    const P = Object.keys(p).sort((a, b) => p[b] - p[a]), Q = Object.keys(q).filter(m => !p[m]), chip = (a, n) => a.slice(0, n).map(m => `<span class="chip">${MUSCLES[m]}</span>`).join('') + (a.length > n ? `<span class="chip">+${a.length - n} 更多</span>` : ''), d = new Date(h.at);
    return `<article class="post"><div class="row"><span class="g sub">${dayTxt(h.day)} ${pad(d.getHours())}:${pad(d.getMinutes())}，用力 ${h.rpe}/10</span>${btn('hmenu:' + h.id, ic('more'), '', `aria-label="${dayTxt(h.day)}的選項" style="width:44px"`)}</div>${btn('wo:' + h.id, `<h2 style="margin-top:0">${esc(h.name)}</h2>`, 'full', 'style="text-align:left"')}
    <div class="tri"><div><span>時間長度</span><b class="n">${hm(h.min)}</b></div><div><span>重量</span><b class="n">${volTxt(vol(h))} ${S.unit}</b></div><div><span>估計熱量</span><b class="n">${h.kcal} 大卡</b></div></div>
    <div class="mus"><div><span class="sub">主要</span>${chip(P, 3)}${Q.length ? `<span class="sub">次要</span>${chip(Q, 2)}` : ''}</div><div data-a="wo:${h.id}" style="cursor:pointer">${bodies(m => p[m] ? '#c9c9cb' : q[m] ? '#707074' : '#1d1d1e')}</div></div></article>`;
}

/* ---------- tab 3: trends ---------- */
const PROG = { min: ['時間', h => h.min], vol: ['重量', vol], sets: ['組', h => work1(h.sets).length], kcal: ['卡路里', h => h.kcal] };
const progTxt = (k, v) => k === 'min' ? (v >= 60 ? `${Math.floor(v / 60)} <small class="tan">小時</small> ${v % 60} <small class="tan">分鐘</small>` : `${v} <small class="tan">分鐘</small>`) : k === 'vol' ? `${volTxt(v)} <small class="tan">${S.unit}</small>` : `${v.toLocaleString()} <small class="tan">${k === 'sets' ? '組' : '大卡（估計）'}</small>`;
function buckets() {
  const n = ui.range, w = n === 7 ? 1 : 7, f = PROG[ui.prog][1];
  return Array.from({ length: n / w }, (_, i) => { const a = since(n - i * w), b = i === n / w - 1 ? Infinity : since(n - (i + 1) * w), d = new Date(a), e = daysAgo(Math.max(0, n - (i + 1) * w)); return { v: S.hist.filter(h => h.at >= a && h.at < b).reduce((x, h) => x + f(h), 0), l: w === 1 ? '週' + '日一二三四五六'[d.getDay()] : `${d.getMonth() + 1}/${d.getDate()}`, t: w === 1 ? dayTxt(ymd(d)) : `${dayTxt(ymd(d))} - ${dayTxt(ymd(e))}` }; });
}
const METRIC = { vol: ['訓練量', vol, v => `${volTxt(v)} ${S.unit}`], kcal: ['卡路里', h => h.kcal, v => `約 ${Math.round(v)} 大卡`], min: ['時間', h => h.min, v => `${v} 分鐘`], rpe: ['用力', h => h.rpe, v => `${v} / 10`] };
const GROUPS = [['肩膀', ['deltoids']], ['核心', ['abs', 'obliques', 'lowerBack']], ['手臂', ['biceps', 'triceps', 'forearm']], ['胸部', ['chest']], ['腿部', ['quadriceps', 'hamstring', 'gluteal', 'calves', 'adductors']], ['背部', ['upperBack', 'trapezius']]];
function heat() {
  const by = {}; for (const h of S.hist) (by[h.day] ||= []).push(h);
  const [, f, fmt] = METRIC[ui.metric], val = d => by[d] ? (ui.metric === 'rpe' ? Math.max(...by[d].map(f)) : by[d].reduce((a, h) => a + f(h), 0)) : 0;
  const wd = wdOff(new Date()), date = (c, r) => daysAgo((15 - c) * 7 + wd - r), vals = Object.keys(by).map(val).sort((a, b) => a - b), q = p => vals[Math.floor(vals.length * p)] || 0;
  const lv = v => !v ? 0 : ui.metric === 'rpe' ? (v <= 4 ? 1 : v <= 6 ? 2 : v <= 8 ? 3 : 4) : v <= q(.25) ? 1 : v <= q(.5) ? 2 : v <= q(.75) ? 3 : 4;
  let months = '<span></span>', lm = -1; for (let c = 0; c < 16; c++) { const m = date(c, 0).getMonth(); months += `<span>${m !== lm && c < 15 ? m + 1 + '月' : ''}</span>`; lm = m; }
  const day = ui.day || S.hist.at(-1)?.day, list = by[day] || [];
  return `<section class="card">${seg('metric', Object.entries(METRIC).map(([k, v]) => [k, v[0]]), ui.metric)}<div class="cal" data-pane="metric">${months}${WD().map((n, r) => `<span>${n}</span>` + Array.from({ length: 16 }, (_, c) => { const d = date(c, r), k = ymd(d), t = `${k} ${val(k) ? fmt(val(k)) : '沒有訓練'}`; return d > daysAgo(0) ? '<span></span>' : `<button data-a="day:${k}" title="${t}" aria-label="${t}" aria-pressed="${ui.day === k}" style="background:var(--h${lv(val(k))})"></button>`; }).join('')).join('')}</div>${scale('少', '多')}
  ${day ? `<p><b>${dayTxt(day)}</b> <span class="sub">${list.map(h => `${esc(h.name)}，${volTxt(vol(h))} ${S.unit}，約 ${h.kcal} 大卡，${h.min} 分鐘，用力 ${h.rpe}/10`).join('；') || '沒有訓練'}</span></p>` : ''}</section>`;
}
function trend() {
  const R = inDays(ui.drange), sets = R.flatMap(h => work1(h.sets)), sum = k => R.reduce((a, h) => a + h[k], 0), tile = (i, t, v, c = '') => `<div class="${c}"><span>${ic(i)}${t}</span><b class="n">${v}</b></div>`;
  const used = [...new Set(S.hist.flatMap(h => h.sets.filter(s => s.w.v).map(s => s.ex)))]; if (!used.includes(ui.ex)) ui.ex = used[0];
  const rec = ui.bodyMode === 'rec', mu = ui.muscle;
  return `${head('趨勢', rb('sharetrend', 'share', '分享'), rb('lib', 'find', '運動資料庫'))}<div class="scr"><h1 class="ttl">趨勢</h1>
  <div class="sec" style="margin-top:0"><h2>進展</h2>${rangeSel('range', ui.range)}</div><section class="card"><span class="sub">總計${PROG[ui.prog][0]}</span><p class="n big" id="pv"></p><p class="sub" id="pd"></p><svg class="ch" data-pane="prog" id="bars" height="210" role="img" aria-label="${PROG[ui.prog][0]}長條圖"></svg><div class="pk">${Object.entries(PROG).map(([k, v]) => btn('prog:' + k, v[0], '', `aria-pressed="${k === ui.prog}"`)).join('')}</div></section>
  <div style="text-align:center;margin-top:26px">${btn('lib', ic('find') + '運動資料庫', 'pill', 'style="padding:0 34px;background:var(--card)"')}</div>
  <div class="sec"><h2>訓練熱力圖</h2></div>${heat()}
  <div class="sec"><h2>數據</h2>${rangeSel('drange', ui.drange)}</div><div class="tiles">${tile('gym', '健身運動', R.length)}${tile('bolt', '已記錄時間', hm(sum('min')))}${tile('fire', '估計大卡', sum('kcal').toLocaleString())}${tile('rep', '次數', sets.reduce((a, s) => a + s.r, 0).toLocaleString())}${tile('kg', '舉重總量', `${volTxt(vol({ sets }))} ${S.unit}`, 'wide')}</div>
  <div class="sec"><h2>肌肉群組</h2>${rangeSel('mrange', ui.mrange)}</div>${seg('mm', [['reps', '次數'], ['sets', '組'], ['vol', '重量']], ui.mm)}<svg class="ch" data-pane="mm" id="radar" height="330" role="img" aria-label="各肌肉群組雷達圖"></svg>
  <div class="sec"><h2>人體熱力圖</h2></div><section class="card">${seg('bodyMode', [['rec', '恢復程度'], ['sets', '7 天組數']], ui.bodyMode)}<div data-pane="bodyMode" style="max-width:300px;margin:14px auto 0">${rec ? bodies(m => `var(--h${m ? recLevel(m) : 0})`, m => `估計恢復 ${recovery(m)}%`) : bodies(m => `var(--h${m ? setLevel(m) : 0})`, m => `${weekSets(m)} 組`)}</div>${rec ? scale('已恢復', '疲勞') : scale('0 組', '14 組以上')}
  <p style="text-align:center" class="${mu ? '' : 'sub'}">${mu ? `<b>${MUSCLES[mu]}</b>：${rec ? `估計恢復 ${recovery(mu)}%${hoursTo90(mu) ? `，約 ${hoursTo90(mu)} 小時後到 90%` : ''}` : `最近 7 天 ${weekSets(mu)} 組`}` : '點一個部位看數字'}</p></section>
  ${(U => U.length ? `<div class="sec"><h2>運動統計數據</h2>${btn('lib', '檢視全部', 'txt')}</div>${list(U.slice(0, 10).map(e => li('st:' + e, '', esc(exName(e)))).join(''))}` : '')([...new Set([...S.hist].reverse().flatMap(h => h.sets.map(s => s.ex)))])}
  ${ui.ex ? `<div class="sec"><h2>單一動作</h2></div><section class="card"><select id="exsel" data-c="exsel" aria-label="選擇動作">${used.map(e => `<option value="${e}" ${e === ui.ex ? 'selected' : ''}>${esc(exName(e))}</option>`).join('')}</select><p class="sub ltxt" style="margin-top:12px"></p><svg class="ch line" height="190" role="img" aria-label="估計單次最大重量走勢"></svg></section>` : ''}</div>`;
}
const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= m) || 10 * p; };
function drawBars() {
  const svg = document.getElementById('bars'); if (!svg) return; const B = buckets(), w = svg.clientWidth, h = 210, r = 46, b = 26, t = 8, u = v => ui.prog === 'vol' && S.unit === 'lb' ? v * LB : v, mx = nice(Math.max(1, ...B.map(x => u(x.v)))), bw = (w - r) / B.length, Y = v => h - b - v / mx * (h - b - t), sel = B[ui.bar], tr = B.filter(x => x.v), av = tr.reduce((a, x) => a + u(x.v), 0) / (tr.length || 1);
  const ax = v => ui.prog === 'min' ? `${Math.round(v)}m` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : Math.round(v), every = B.length > 8 ? 3 : B.length === 7 ? 2 : 1;
  svg.innerHTML = [0, .5, 1].map(k => `<path d="M0 ${Y(mx * k)}H${w - r}" stroke="#5a5a5c"/><text x="${w - r + 7}" y="${Y(mx * k) + 5}">${ax(mx * k)}</text>`).join('') + B.map((x, i) => `${i % every ? '' : `<path d="M${i * bw} ${t}V${h}" stroke="#5a5a5c" stroke-dasharray="3 3"/><text x="${i * bw + 5}" y="${h - 6}">${x.l}</text>`}${x.v ? `<path d="M${i * bw + bw * .2} ${h - b}V${Y(u(x.v)) + 4}q0-4 4-4h${Math.max(0, bw * .6 - 8)}q4 0 4 4V${h - b}z" fill="${sel && i !== ui.bar ? '#6d5a49' : '#b8926f'}"/>` : ''}<rect data-a="bar:${i}" x="${i * bw}" y="0" width="${bw}" height="${h}" fill="transparent" style="cursor:pointer"/>`).join('') + (tr.length ? `<path d="M0 ${Y(av)}H${w - r}" stroke="#d8d8da" stroke-dasharray="4 4" pointer-events="none"/><text x="${w - r - 4}" y="${Math.max(12, Y(av) - 5)}" text-anchor="end" pointer-events="none" style="fill:#d8d8da">平均</text>` : '');
  document.getElementById('pv').innerHTML = progTxt(ui.prog, sel ? sel.v : B.reduce((a, x) => a + x.v, 0));
  document.getElementById('pd').textContent = sel ? sel.t : `${dayTxt(ymd(new Date(since(ui.range))))} - ${dayTxt(ymd(new Date()))}`;
}
function drawRadar() {
  const svg = document.getElementById('radar'); if (!svg) return; const w = svg.clientWidth, cx = w / 2, cy = 168, R = Math.min(112, w / 2 - 66), S7 = inDays(ui.mrange).flatMap(h => work1(h.sets));
  const V = GROUPS.map(([, ms]) => S7.filter(s => exInfo(s.ex)[2].some(m => ms.includes(m))).reduce((a, s) => a + (ui.mm === 'reps' ? s.r : ui.mm === 'sets' ? 1 : toKg(s.w) * s.r), 0)), mx = Math.max(1, ...V), P = (i, r) => { const a = (-60 + i * 60) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  svg.innerHTML = [.25, .5, .75, 1].map(k => `<circle cx="${cx}" cy="${cy}" r="${R * k}" fill="none" stroke="#48484a"/>`).join('') + V.map((_, i) => `<path d="M${cx} ${cy}L${P(i, R)}" stroke="#48484a"/>`).join('') + `<path d="M${V.map((v, i) => P(i, R * v / mx)).join('L')}z" fill="#b8926f66" stroke="#c09a76" stroke-width="2" stroke-linejoin="round"/>` + GROUPS.map(([n], i) => { const [x, y] = P(i, R + (i % 3 === 1 ? 32 : 28)); return `<text x="${x}" y="${y - 3}" text-anchor="middle" style="fill:#fff;font-weight:700;font-size:15px">${n}</text><text x="${x}" y="${y + 15}" text-anchor="middle" style="fill:var(--tan);font-weight:700;font-size:15px">${ui.mm === 'vol' ? volTxt(V[i]) : V[i]}</text>`; }).join('');
}
function drawLine() {
  for (const svg of document.querySelectorAll('.line')) {
    const ex = svg.dataset.ex || ui.ex, bw = svg.dataset.bw, txt = svg.parentNode.querySelector('.ltxt');
    const pts = (bw ? S.bwl.map(x => [x.at, toKg(x), x.day]) : S.hist.map(h => [h.at, Math.max(0, ...h.sets.filter(s => s.ex === ex).map(e1rm)), h.day])).filter(p => p[1]).map(p => [p[0], Math.round(p[1] * (S.unit === 'lb' ? LB : 1) * 10) / 10, p[2]]);
    const w = svg.clientWidth, h = 190, l = 6, r = 44, t = 14, b = 26; if (!w) continue; if (!pts.length) { txt.textContent = '還沒有加重紀錄。'; svg.innerHTML = ''; continue; }
    let lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])); const st = [...(bw ? [1, 2] : []), 5, 10, 20, 25, 50, 100].find(s => (hi - lo) / s <= 3) || 200; lo = Math.floor(lo / st) * st; hi = Math.max(lo + st, Math.ceil(hi / st) * st);
    const x0 = pts[0][0], x1 = pts.at(-1)[0], X = v => x1 === x0 ? (l + w - r) / 2 : l + (v - x0) / (x1 - x0) * (w - l - r - 6), Y = v => t + (hi - v) / (hi - lo) * (h - t - b), k = clamp(svg.pt ?? pts.length - 1, 0, pts.length - 1), p = pts[k], md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
    let g = ''; for (let v = lo; v <= hi; v += st) g += `<path d="M0 ${Y(v)}H${w - r}" stroke="#4a4a4c"/><text x="${w - r + 7}" y="${Y(v) + 4}">${v}</text>`;
    svg.innerHTML = `${g}<path d="M${X(p[0])} ${t}V${h - b}" stroke="#8a8a8d" stroke-dasharray="3 3"/><path d="M${pts.map(q => X(q[0]) + ' ' + Y(q[1])).join('L')}" fill="none" stroke="#c09a76" stroke-width="2" stroke-linejoin="round"/><circle cx="${X(p[0])}" cy="${Y(p[1])}" r="5" fill="#c09a76" stroke="#2b2b2b" stroke-width="2"/><text x="0" y="${h - 6}">${md(pts[0][2])}</text>${pts.length > 1 ? `<text x="${w - r}" y="${h - 6}" text-anchor="end">${md(pts.at(-1)[2])}</text>` : ''}`;
    txt.textContent = `${md(p[2])} ${bw ? '體重' : '估計單次最大重量'} ${p[1]} ${S.unit}`;
    svg.onpointermove = svg.onpointerdown = e => { const x = e.clientX - svg.getBoundingClientRect().left; let n = 0; pts.forEach((q, i) => { if (Math.abs(X(q[0]) - x) < Math.abs(X(pts[n][0]) - x)) n = i; }); if (n !== k) { svg.pt = n; drawLine(); } };
  }
}

/* ---------- tab 4: you ---------- */
function me() {
  const n = S.name || '我';
  return `${head('帳戶', '', rb('go:set', 'gear', '設定'))}<div class="scr"><h1 class="ttl">帳戶</h1><section class="card"><div class="row" style="gap:16px"><span class="av bigav">${esc([...n][0])}</span><div class="g"><h2>${esc(n)}</h2><span class="sub">體重 ${wTxt(S.bw)}</span></div></div>
  <div class="tri" style="margin:18px 0 16px"><div style="border:0;padding:0"><span>健身運動</span><b class="n">${S.hist.length}</b></div><div style="border:0"><span>連續</span><b class="n">${streak()} 星期</b></div><div style="border:0"><span>範本</span><b class="n">${S.tpls.length}</b></div></div><div class="row">${btn('go:prof', '檢視個人資料', 'pill sm g')}${rb('sheet:profile', 'pen', '編輯名稱和體重')}${rb('shareme', 'share', '分享')}</div></section>
  ${bridge() && !cloud.email && S.hist.length ? `<div class="ban" style="margin-top:14px"><b>資料還沒備份</b><p class="sub">刪除 App 後，這支手機上的紀錄會消失。</p><div class="wrap">${btn('go:acct', '用 Google 備份', 'pill sm')}</div></div>` : ''}
  <p class="lab">控制台</p>${list(li('tab:home', 'gym', '健身運動') + li('cal', 'cal', '日曆') + li('go:prs', 'cup', '個人紀錄') + li('go:bwt', 'scale', '體重紀錄', S.bwl.length ? wTxt(S.bw) : '') + li('tpls', 'clip', '範本') + li('go:gymp', 'house', '健身房', esc(S.set.gyms.find(g => g.id === S.set.gym)?.name || '')))}
  <p class="lab">更多設置</p>${list(li('go:fit', 'me', '健身個人檔案') + li('go:acct', 'save', '帳戶與備份', bridge() ? cloud.email ? cloudLine() : '還沒備份' : site() ? '匯出備份' : '') + li('lib', 'find', '運動資料庫') + li('go:set', 'gear', '設定'))}</div>`;
}

/* ---------- workout and template tables ---------- */
const parseT = v => { v = String(v).trim(); if (v.includes(':')) { const [a, b] = v.split(':'); return (+a || 0) * 60 + (+b || 0); } const n = nval(v); return n == null ? null : v.length > 2 ? Math.floor(n / 100) * 60 + n % 100 : n; };
const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`;
function blockCard(c, k) {
  const b = blkList(c)[k], L = steps(b), w = c === 'w', hh = c === 'h', done = w && blockDone(b), min = (w || hh) && (ui.open[b.id] ?? (hh ? !k : !done)) === false, A = w ? active() : null, multi = b.items.length > 1;
  const title = b.items.map((it, i) => `<div class="top">${btn('ex:' + it.ex, thumb(it.ex), 'tb0', `aria-label="${esc(exName(it.ex))}的說明"`)}${btn(w || hh ? `fold:${c}:${k}` : 'noop', `${multi ? letters(i) + '．' : ''}${esc(exName(it.ex))}${hh ? `<small>${b.sets} 組</small>` : min ? `<span class="dash">${L.filter(x => x.i === i).map(x => `<i class="${x.done ? 'on' : ''}"></i>`).join('')}</span>` : (l => l ? `<small>上次 ${l}</small>` : '')(lastTxt(it.ex))}`, 'nm')}${i ? '' : btn(`tune:${c}:${k}`, ic('more'), '', `aria-label="${esc(exName(it.ex))}的選項" style="width:44px;color:var(--sub)"`)}</div>`).join('');
  const sug = w && !multi && !min && !Object.keys(b.done || {}).length && rank(b.items[0].ex)[0], hint = sug && learned(b.items[0].ex, sug) > 1;
  return `<section class="ex ${min ? 'min' : ''}" id="b-${b.id}">${kindTxt(b) ? `<span class="tag">${kindTxt(b)}${multi ? '，動作之間不休息' : `，每次降 ${b.drop.pct}%`}</span>` : ''}${title}
  ${min ? '' : b.items.filter(it => S.exn[it.ex]).map(it => btn('exn:' + it.ex, `${ic('pen')}<span>${multi ? esc(exName(it.ex)) + '：' : ''}${esc(S.exn[it.ex])}</span>`, 'nt', 'aria-label="編輯動作備註"')).join('')}
  ${hint ? `<div class="row" style="padding:8px 6px 0"><span class="g sub">你常換成${esc(exName(sug))}</span>${btn(`swapto:${k}:0:${sug}:habit`, '換過去', 'txt')}</div>` : ''}
  ${min ? '' : `<div class="tb ${hh ? 'four' : ''}"><div class="tr"><span>組</span><span>休息</span>${multi ? '<span>次數</span>' : colBtn(b.items[0].ex)}<span>${!multi && isCardio(b.items[0].ex) ? distU() : S.unit}</span>${hh ? '' : `<span>${w ? ic('tick') : ''}</span>`}</div>${L.map(x => { const o = x.done || x, first = !x.i && !x.st, now = A && A.k === k && A.c.key === x.key ? 'now' : '', n = `第 ${x.s + 1} 組${multi ? letters(x.i) : ''}${x.st ? '遞減' : ''}`, rest = hh ? x.rest : x.done ? x.done.rest : b.rest;
    const no = o.wu ? '熱' : L.filter(y => y.i === x.i && !y.st && y.s <= x.s && !(y.done || y).wu).length;
    return `<div class="tr ${o.wu ? 'wu' : ''}" data-sw="${c}:${k}:${x.key}">${x.st ? `<b class="${now}">↳</b>` : btn(`wu:${c}:${k}:${x.key}`, `${no}${multi ? letters(x.i) : ''}`, `sn ${now}`, `aria-pressed="${!!o.wu}" aria-label="${n}，${o.wu ? '熱身組，改回正式組' : '改成熱身組'}"`)}${first && !x.done ? `<input id="t-${x.key}" class="${now}" data-c="rest:${c}:${k}:${x.key}" value="${rest == null ? '-' : mmss(rest)}" aria-label="${n}之前的休息時間">` : `<b class="${now}">${first && rest != null ? mmss(rest) : '-'}</b>`}${timed(x.it.ex) ? `<input id="d-${x.key}" class="${now}" data-c="d:${c}:${k}:${x.key}" value="${o.d != null ? mmss(o.d) : hh ? '-' : '00:30'}" aria-label="${n}時間長度">` : `<input id="r-${x.key}" class="${now}" data-c="r:${c}:${k}:${x.key}" inputmode="numeric" value="${o.r || '-'}" aria-label="${n}次數">`}${isCardio(x.it.ex) ? `<input id="k-${x.key}" class="${now}" data-c="km:${c}:${k}:${x.key}" inputmode="decimal" value="${distV(o.km || 0)}" aria-label="${n}距離 ${distU()}">` : `<input id="w-${x.key}" class="${now}" data-c="w:${c}:${k}:${x.key}" inputmode="decimal" value="${disp(o.w)}" aria-label="${n}重量 ${S.unit}">`}${hh ? '' : w ? btn(`tick:${k}:${x.key}`, ic('tick'), `tick ${x.done ? 'on' : ''}`, `aria-label="${n}${x.done ? '，取消完成' : '，完成'}"`) : first ? btn(`rmset:${c}:${k}:${x.s}`, ic('minus'), 'tick', `aria-label="刪除第 ${x.s + 1} 組"`) : '<span></span>'}</div>`; }).join('')}</div>
  <div class="foot">${btn(`addset:${c}:${k}`, ic('plus') + (multi ? '加一輪' : '加一組'), 'pill sm')}${rb('st:' + b.items[0].ex, 'trend', '趨勢')}</div>`}</section>`;
}
function work() {
  const W = S.W, R = W.rest && W.rest.end > Date.now() ? W.rest : null, left = R ? Math.ceil((R.end - Date.now()) / 1000) : 0;
  return `<div class="${R ? 'resting' : ''}" style="height:100%">${head(`<span id="elapsed" class="n">${clock((Date.now() - W.start) / 1000)}</span>`, rb('leave', 'down', '收起訓練') + rb('sheet:wmenu', 'more', '訓練選項'), '<span style="width:44px"></span>' + btn('finish', ic('flag'), 'rb', 'aria-label="結束訓練"'), 'on')}
  <div class="scr" id="work">${S.hint ? '' : `<div class="ban row"><div class="g"><b>手勢</b><p class="sub">在一組上向右滑可記錄或取消，向左滑可刪除。點組別的數字，可改成熱身組。按住動作名稱可以拖曳排序。</p></div>${btn('hint', ic('x'), '', 'aria-label="關閉提示" style="width:44px"')}</div>`}${W.blocks.map((_, k) => blockCard('w', k)).join('') || `<p class="sub" style="text-align:center;padding:60px 20px">還沒有動作。按下方的加號加入，或看看建議。</p>`}</div>
  <div class="fab">${btn('sheet:suggest', ic('star') + '建議', 'pu pill')}${btn('pick:w:new', ic('plus'), 'w pill', 'aria-label="加入動作"')}</div>
  ${R ? `<div class="rs glass"><div class="row"><span class="n" id="cd">${mmss(Math.max(0, R.total - left))}</span><span class="g"></span>${btn('rest:-15', '−15')}${btn('rest:15', '+15')}${btn('rest:x', '跳過')}<span class="sub" style="color:#ddd">/ ${mmss(R.total)}</span></div><div class="bar"><i id="cb" style="width:${clamp(100 - left / R.total * 100, 0, 100)}%"></i></div></div>` : ''}</div>`;
}
const edit = () => `${head('編輯範本', rb('canceledit', 'x', '取消'), btn('saveedit', '儲存', 'pill w sm'), 'on')}<div class="scr" id="work"><label class="lb" style="padding:0 8px 14px">名稱<input id="tname" value="${esc(S.edit.name)}" maxlength="20"></label><label class="lb" style="padding:0 8px 14px">標籤（用逗號分開）<input id="ttags" value="${esc((S.edit.tags || []).join('，'))}" maxlength="60" placeholder="例如：增肌，健身房"></label>${S.edit.blocks.map((_, k) => blockCard('e', k)).join('')}${btn('pick:e:new', ic('plus') + '加入動作', 'pill full')}${S.tpls.some(t => t.id === S.edit.id) ? btn('deltpl', '刪除這份範本', 'txt full', 'style="margin-top:12px;color:var(--red)"') : ''}</div>`;

/* ---------- exercise pages ---------- */
const exEn = id => EXERCISES[id] ? GUIDE[id]?.[0] || '' : S.custom[id]?.[5] || '';
const exZh = id => exInfo(id)[0];
const LEVEL = ['', '初學者', '中等程度', '進階'];
const compound = id => exInfo(id)[3].length > 1;
const sess = id => S.hist.map(h => ({ h, L: work1(h.sets).filter(s => s.ex === id) })).filter(d => d.L.length);
const setCount = id => S.hist.reduce((a, h) => a + h.sets.filter(s => s.ex === id).length, 0);
const similar = id => allEx().filter(e => e !== id && isCardio(e) === isCardio(id) && exInfo(e)[2].some(m => exInfo(id)[2].includes(m)));
const hero = id => thumb(id, 'hero');
const sec = (t, r = '') => `<div class="sec"><h2>${t}</h2>${r}</div>`;
function ex() {
  const id = ui.over.at(-1).id, e = exInfo(id), g = GUIDE[id], t = ui.et, en = exEn(id), fav = S.set.fav.includes(id), card = isCardio(id), tm = timed(id);
  const about = () => `${hero(id)}<section class="card two" style="margin-top:12px"><div class="row"><span class="blue">${ic('pen')}</span><div><b>手動記錄</b><p class="sub">運動類型</p></div></div><div class="row"><span class="tan">${ic('scale')}</span><div><b>${g ? LEVEL[g[1]] : '未設定'}</b><p class="sub">困難度</p></div></div></section>
    ${sec('器材')}<section class="card row">${ic(e[1] === '自重' ? 'lift' : 'gym')}<b>${esc(e[1])}</b></section>
    ${similar(id).length ? `${sec('相類似的運動')}<div class="hs">${similar(id).slice(0, 10).map(x => btn('ex:' + x, `${hero(x)}<b>${esc(exName(x))}</b><span class="sub">${setCount(x)} 組已記錄</span>`, 'hc')).join('')}</div>` : ''}`;
  const mus = () => `${sec('目標肌肉')}<section class="card mus" style="background:var(--card)"><div><b>主要</b>${e[2].map(m => `<span class="chip">${MUSCLES[m]}</span>`).join('')}${e[3].length ? `<b>次要</b>${e[3].map(m => `<span class="chip">${MUSCLES[m]}</span>`).join('')}` : ''}</div>${bodies(m => e[2].includes(m) ? '#c9c9cb' : e[3].includes(m) ? '#707074' : '#2b2b2b')}</section>
    ${sec('進階目標設定')}<section class="card">${[...e[2].map(m => [m, 10]), ...e[3].map(m => [m, 4])].map(([m, n]) => `<div class="lv"><div class="row"><b class="g">${MUSCLES[m]}</b><span class="sub">${n}/10</span></div><div><i style="width:${n * 10}%"></i></div></div>`).join('')}</section><p class="sub note">App 估算疲勞和恢復時，用的就是這個比重。</p>`;
  const tag = a => `<div class="wrap">${a.map(x => `<span class="tg1">${x}</span>`).join('')}</div>`;
  const tips = [['pulse', '自動偵測運動', 'Apple Watch 版完成後，才能用手腕動作自動偵測。目前請手動記錄。'], card ? ['rep', '時間和距離', '輸入器材螢幕上顯示的時間和距離。'] : e[1] === '啞鈴' ? ['kg', '啞鈴重量', '輸入單手啞鈴的重量。'] : e[1].includes('槓') ? ['kg', '槓鈴重量', '輸入槓和槓片加起來的總重量。'] : e[1] === '自重' ? ['kg', '自重動作', '重量填 0。有額外負重時，填負重的重量。'] : ['kg', '器材重量', '輸入機器上重量選擇器顯示的重量。']];
  const how = () => g ? `${sec('訓練風格')}${tag([card ? '有氧' : compound(id) ? '肌力訓練' : '健美'])}${sec('運動目標')}${tag(card ? ['心肺耐力'] : tm ? ['肌耐力'] : ['增肌', '力量'])}
    ${card ? '' : `${sec('程式設計')}<div class="two"><section class="card" style="text-align:center"><b>組間休息</b><p class="sub">${compound(id) ? '2–3 分鐘' : '60–90 秒'}</p></section><section class="card" style="margin:0;text-align:center"><b>${tm ? '典型時間' : '典型次數範圍'}</b><p class="sub">${tm ? '20–60 秒' : compound(id) ? '5–10' : '8–15'}</p></section></div>`}
    ${sec('如何執行')}<ol class="card ol">${g[2].map(x => `<li>${x}</li>`).join('')}</ol>${sec('指導提示')}<section class="card">${g[3].map(x => `<p style="padding:5px 0">${x}</p>`).join('')}</section>
    ${sec('記錄提示')}<div class="hs">${tips.map(([i, a, b]) => `<section class="card hc wd"><span class="tan">${ic(i)}</span><b>${a}</b><p class="sub">${b}</p></section>`).join('')}</div><p class="sub note">指導內容是一般建議。有傷病或疼痛時，請先詢問醫師或教練。</p>` : '<p class="sub" style="padding:30px 4px">自訂動作沒有指導內容。</p>';
  return `${head(esc(exName(id)), rb('back', 'x', '關閉'), rb('fav:' + id, fav ? 'fav1' : 'fav0', fav ? '取消收藏' : '收藏').replace('"rb"', ui.say ? '"rb say" data-say="已收藏"' : '"rb"') + rb('sheet1:exmenu:' + id, 'more', '更多選項'))}<div class="scr low"><h1 class="ttl" style="padding-bottom:4px;font-size:27px">${esc(exName(id))}</h1><p class="sub" style="padding:0 4px 16px">${esc(S.set.en ? exZh(id) : en)}</p><div class="stk">${seg('et', [['about', '關於'], ['mus', '肌肉'], ['how', '指導']], t)}</div><div class="pane" data-pane="et">${{ about, mus, how }[t]()}</div></div><div class="fab">${btn('st:' + id, ic('trend') + '趨勢', 'pill w full bot')}</div>`;
}
const kgR = kg => { const v = S.unit === 'kg' ? kg : kg * LB; return Math.round(v * 2) / 2; };
const mini = V => { const m = Math.max(...V, 1); return `<svg class="mb" viewBox="0 0 96 48" aria-hidden="true">${V.map((v, i) => `<rect x="${i * 12 + (8 - V.length) * 12 + 1}" y="${48 - Math.max(3, v / m * 46)}" width="9" height="${Math.max(3, v / m * 46)}" rx="2" fill="${i === V.length - 1 ? '#c09a76' : '#6d5a49'}"/>`).join('')}</svg>`; };
function st() {
  const id = ui.over.at(-1).id, D = sess(id), all = D.flatMap(d => d.L), can = !S.edit && !S.rec && ui.tab !== 'work', r7 = D.slice(-8), one = Math.max(0, ...all.map(e1rm)), loaded = all.filter(s => s.r && s.w.v);
  const stat = (t, f, fmt) => { const V = r7.map(d => f(d.L)); return `<section class="card row"><div class="g"><b>${t}</b><p class="sub">最近一次</p><p class="n" style="font-size:23px">${fmt(V.at(-1))}</p><p class="sub">8 次內最高 ${fmt(Math.max(...V))}</p></div>${mini(V)}</section>`; }, sum = (L, f) => L.reduce((a, s) => a + f(s), 0);
  const data = () => `${one ? `<section class="card"><b>估計單次最大重量</b><p class="sub ltxt" style="margin-top:4px"></p><svg class="ch line" data-ex="${id}" height="190" role="img" aria-label="估計單次最大重量走勢"></svg></section>` : ''}${loaded.length ? stat('最大重量', L => Math.max(0, ...L.map(s => toKg(s.w))), v => `${kgR(v)} ${S.unit}`) + stat('訓練量', L => sum(L, s => toKg(s.w) * s.r), v => `${volTxt(v)} ${S.unit}`) : ''}${all.some(s => s.r) ? stat('次數', L => sum(L, s => s.r), v => `${v} 下`) : ''}${all.some(s => s.d) ? stat('時間長度', L => sum(L, s => s.d || 0), v => mmss(v)) : ''}${all.some(s => s.km) ? stat('距離', L => sum(L, s => s.km || 0), v => `${distV(v)} ${distU()}`) : ''}${stat('組數', L => L.length, v => `${v} 組`)}`;
  const pr = () => { if (!loaded.length) return '<p class="sub" style="padding:30px 4px">這個動作還沒有負重紀錄。</p>'; const mx = Math.max(...loaded.map(s => toKg(s.w))), d = D.find(d => d.L.some(s => s.r && toKg(s.w) === mx));
    return `<section class="card"><h2>個人紀錄</h2><div class="two" style="margin-top:14px;text-align:center"><div><p class="n row" style="justify-content:center;font-size:22px"><span class="tan">${ic('medal')}</span>${kgR(one)} ${S.unit}</p><span class="sub">預估 1RM</span></div><div><p class="n row" style="justify-content:center;font-size:22px"><span class="tan">${ic('cup')}</span>${kgR(mx)} ${S.unit}</p><span class="sub">最佳紀錄（${dayTxt(d.h.day)}）</span></div></div></section>
    <section class="card"><h2>PR 分析</h2><div class="pt"><span>次數</span><span>最佳紀錄（${S.unit}）</span><span>預測（${S.unit}）</span>${Array.from({ length: 12 }, (_, i) => { const n = i + 1, b = Math.max(0, ...loaded.filter(s => s.r === n).map(s => toKg(s.w))); return `<b>${n}</b><b class="n">${b ? kgR(b) : '-'}</b><b class="n tan">${kgR(n === 1 ? one : one / (1 + n / 30))}</b>`; }).join('')}</div><p class="sub" style="margin-top:12px">預測值由你的最佳表現推算（Epley 公式），僅供參考。</p></section>`; };
  const log = () => [...D].reverse().map(({ h, L }) => { const body = `<span class="g"><b>${esc(h.name)}</b> <span class="sub">${when(h.at)}</span><br><span class="sub">${L.map(s => setTxt(s)).join('、')}</span></span>`; return can ? btn('wo:' + h.id, body + ic('next'), 'rowc one') : `<div class="rowc one">${body}</div>`; }).join('');
  return `${head(esc(exName(id)), rb('back', 'x', '關閉'), '', 'on')}<div class="scr low"><div class="stk">${seg('stt', [['data', '數據'], ['pr', '個人紀錄'], ['log', '記錄']], ui.stt)}</div><div class="pane" data-pane="stt">${D.length ? { data, pr, log }[ui.stt]() : '<p class="sub" style="padding:30px 4px;text-align:center">還沒有這個動作的紀錄。</p>'}</div></div>`;
}

/* ---------- weekly goal and score ---------- */
const goalFor = w => { let g = { n: 1, by: 'n' }; for (const x of S.set.goals) if (x.from <= w) g = x; return g; };
const counted = () => S.hist.filter(h => S.set.ext || !h.imp);
const weekVal = (w, by, H = counted()) => { const e = new Date(w); e.setDate(e.getDate() + 7); return H.filter(h => h.at >= w && h.at < +e).reduce((a, h) => a + (by === 'min' ? h.min : 1), 0); };
function score() {
  const w = weekStart(Date.now()), g = goalFor(w), v = weekVal(w, g.by), hit = new Set(S.hist.filter(h => h.at >= w).flatMap(h => h.sets.flatMap(s => exInfo(s.ex)[2]))), k = GROUPS.filter(([, ms]) => ms.some(m => hit.has(m))).length;
  return { g, v, k, t: Math.round(60 * Math.min(1, v / g.n) + 40 * k / 6) };
}
const goalTxt = g => g.by === 'min' ? `${g.n} 分鐘` : `${g.n} 次`;

/* ---------- account pages ---------- */
const EXP = [['1', '初學者', '訓練少於 3 個月'], ['2', '中等程度', '訓練 3 個月至 1 年'], ['3', '進階', '訓練多年'], ['4', '專業', '選手或教練']];
const GOAL = [['gen', '一般健身運動'], ['lose', '減肥'], ['shape', '塑造肌肉'], ['gain', '增加肌肉'], ['str', '增強力量'], ['bb', '健美'], ['cross', '交叉訓練／健身'], ['oly', '舉重']];
const PLAN = { str: [4, 5, 150], oly: [4, 5, 150], bb: [4, 10, 90], gain: [4, 10, 90], shape: [3, 12, 75], cross: [3, 15, 60], lose: [3, 15, 60], gen: [3, 10, 90] };
const plan = () => { const k = Object.keys(PLAN).find(x => S.set.aim.includes(x)); return { p: k ? PLAN[k] : null, n: { 1: 4, 2: 5, 3: 6, 4: 6 }[S.set.exp] || 5 }; };
const age = () => { if (!S.set.birth) return null; const b = new Date(S.set.birth + 'T00:00'), n = new Date(); return n.getFullYear() - b.getFullYear() - (n < new Date(n.getFullYear(), b.getMonth(), b.getDate()) ? 1 : 0); };
const hrMax = () => S.set.hr || (age() != null ? Math.round(208 - .7 * age()) : null);
const li = (a, i, t, v = '', x = '') => btn(a, `${i ? ic(i) : ''}<span class="g">${t}</span><span class="sub">${v}</span>${ic('next')}`, 'li', x);
const fl = (t, c, i = '') => `<label class="li fl">${i ? ic(i) : ''}<span class="g">${t}</span>${c}</label>`;
const tog = (k, t) => btn('flag:' + k, `<span class="g">${t}</span><span class="tgl" aria-hidden="true"></span>`, 'li', `role="switch" aria-checked="${!!S.set[k]}"`);
const segs = (a, o, v) => seg(a, o, v).replace('"seg"', '"seg mi"');
const step = (a, v, lo, hi) => `<span class="stp">${btn(a + ':-1', ic('minus'), '', `aria-label="減少" ${v <= lo ? 'disabled' : ''}`)}${btn(a + ':1', ic('plus'), '', `aria-label="增加" ${v >= hi ? 'disabled' : ''}`)}</span>`;
const page = (t, h, r = '', x = 'back') => `${head(t, rb('back', x, x === 'x' ? '關閉' : '返回'), r, 'on')}<div class="scr">${h}</div>`;
const list = h => `<section class="card" style="padding:4px 18px">${h}</section>`;
const sel = (id, a, o, v, l) => `<select id="${id}" data-c="${a}" aria-label="${l}">${o.map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const P = {
  prof() { const n = S.name || '我', L = [...S.hist].reverse(); return page(esc(n), `<div class="row" style="gap:16px;padding:6px 4px"><span class="av bigav">${esc([...n][0])}</span><div class="tri g" style="margin:0;text-align:center"><div style="border:0;padding:0"><b class="n">${S.hist.length}</b><span>健身運動</span></div><div style="padding:0"><b class="n">${S.tpls.length}</b><span>範本</span></div><div style="padding:0"><b class="n">${Math.round(S.hist.reduce((a, h) => a + h.min, 0) / 60)}</b><span>小時</span></div></div></div><div class="row" style="padding:12px 4px"><b style="font-size:19px">${esc(n)}</b>${streak() ? `<span class="bdg tan">${ic('bolt')}連續 ${streak()} 星期</span>` : ''}</div>${btn('shareme', ic('share') + '分享個人檔案', 'pill sm full')}<p style="height:18px"></p>${L.slice(0, ui.feed).map(post).join('')}${L.length > ui.feed ? btn('more', '顯示更多', 'pill full', 'style="margin-top:14px"') : ''}`, rb('sheet:profile', 'pen', '編輯名稱')); },
  fit() { const s = S.set; return page('健身個人檔案', `${list(li('go:conn', 'heart', 'Apple 健康', hState()))}<p class="lab">個人資料</p>${list(fl('性別', sel('f-sex', 'set:sex', [['', '未設定'], ['m', '男性'], ['f', '女性'], ['o', '其他']], s.sex, '性別')) + fl('生日日期', `<input type="date" id="f-birth" data-c="set:birth" max="${ymd(new Date())}" value="${s.birth}">`) + fl(`體重（${S.unit}）`, `<input id="f-bw" data-c="bw" inputmode="decimal" value="${disp(S.bw)}">`) + fl('高度（公分）', `<input id="f-h" data-c="num:h:80:250" inputmode="decimal" placeholder="未設定" value="${s.h || ''}">`))}<p class="sub note">體重用來估算卡路里，生日用來估算最高心跳率。資料只存在這台裝置。</p>${list(li('go:hrz', '', '心跳頻率區域') + li('go:expr', '', '健身經驗', EXP.find(x => x[0] === s.exp)?.[1] || '未設定') + li('go:aim', '', '健身目標', s.aim.length ? `${s.aim.length} 項` : '未設定') + li('go:wkg', '', '周連續記錄', `每週 ${goalTxt(goalFor(weekStart(Date.now())))}`) + li('go:inj', '', '受傷與避免的部份', s.avoid.length ? `${s.avoid.length} 個部位` : '無'))}`); },
  hrz() { const m = hrMax(), Z = S.set.zones, B = [50, ...Z, 100], N = [['熱身', '#9fb6f3'], ['耐力', '#a6e3d3'], ['中等', '#d3f27f'], ['高強度', '#edc07c'], ['極限', '#e88b7d']];
    return page('心跳頻率區域', `${list(fl('最高目標心跳率', `<input id="f-hr" data-c="num:hr:100:230" inputmode="numeric" placeholder="輸入數字" value="${m || ''}"><span class="sub">bpm</span>`))}<p class="sub note">${age() == null && !S.set.hr ? `先在健身個人檔案填生日，或直接輸入數字。` : '預設是 208 減去年齡乘以 0.7。也可以自己輸入。'}</p><p class="lab">心跳頻率區域</p><section class="card zn">${B.map((p, i) => `<div class="zb"><span class="ln1"></span><div class="g"><b class="n">${p}%</b><span class="sub">${m ? ` ${Math.round(m * p / 100)} 次/分` : ''}</span></div>${i && i < 5 ? step(`zone:${i - 1}`, p, B[i - 1] + 1, B[i + 1] - 1) : ''}</div>${i < 5 ? `<div class="zz"><i style="background:${N[i][1]}">${i + 1}</i><b>區間 ${i + 1}</b><span class="sub">${N[i][0]}</span></div>` : ''}`).join('')}</section>${btn('zreset', '把心跳頻率設定還原至預設', 'pill full', 'style="margin-top:14px"')}<p class="sub note">在 iPhone App 連接 Apple 健康後，訓練記錄會用這些區間統計心率。</p>`); },
  expr() { return page('健身經驗', `<div role="group">${EXP.map(([k, t, d]) => btn('expr:' + k, `<span class="g"><b>${t}</b><br><span class="sub">${d}</span></span>${S.set.exp === k ? `<span class="tan">${ic('tick')}</span>` : ''}`, 'rowc one', `aria-pressed="${S.set.exp === k}"`)).join('')}</div><p class="sub note">會影響自動安排的動作數量，目前是 ${plan().n} 個。</p>`); },
  aim() { const p = plan().p; return page('健身目標', `<div role="group">${GOAL.map(([k, t]) => btn('aim:' + k, `<b class="g">${t}</b>${S.set.aim.includes(k) ? `<span class="tan">${ic('tick')}</span>` : ''}`, 'rowc one', `aria-pressed="${S.set.aim.includes(k)}"`)).join('')}</div><p class="sub note">${p ? `自動安排會用每個動作 ${p[0]} 組、每組 ${p[1]} 下、休息 ${p[2]} 秒。` : '可以選多項。會影響自動安排的組數、次數和休息時間。'}</p>`); },
  wkg() { const g = goalFor(weekStart(Date.now())); return page('周連續記錄', `${list(fl('計算方式', sel('g-by', 'gby', [['n', '訓練次數'], ['min', '訓練分鐘']], g.by, '計算方式')) + `<div class="li"><span class="g">每週目標<br><span class="sub">${goalTxt(g)}</span></span>${step('gn', g.n, g.by === 'min' ? 30 : 1, g.by === 'min' ? 900 : 7)}</div>` + tog('ext', '計入匯入的健身記錄'))}<p class="sub note">達到每週目標，連續星期數才會增加。修改後從本週開始生效，之前的星期不會重算。</p>`); },
  inj() { return page('受傷與避免的部份', `<p class="lab" style="margin-top:6px">要避免的部位（${S.set.avoid.length}）</p><div class="wrap">${Object.entries(MUSCLES).map(([k, v]) => btn('avoid:' + k, v, `pill sm ${S.set.avoid.includes(k) ? 'w' : ''}`, `aria-pressed="${S.set.avoid.includes(k)}"`)).join('')}</div><p class="sub note">自動安排、建議和教練都會避開會用到這些部位的動作。你自己仍然可以加入。</p>${S.set.no.length ? `<p class="lab">不推薦的動作</p>${list(S.set.no.map(e => `<div class="li">${thumb(e, 's')}<b class="g">${esc(exName(e))}</b>${btn('noex:' + e, '恢復', 'txt')}</div>`).join(''))}` : ''}`); },
  gymp() { return page('健身房', `<p class="sub note" style="margin-top:0">自動安排和建議只會選目前健身房有的器材。</p>${S.set.gyms.map(g => `<div class="rowc one">${btn('usegym:' + g.id, `<span class="${S.set.gym === g.id ? 'tan' : 'sub'}">${ic(S.set.gym === g.id ? 'tick' : 'gym')}</span><span class="g"><b>${esc(g.name)}</b><br><span class="sub">${g.off.length ? `${EQ().length - g.off.length} 種器材` : '所有器材'}</span></span>`, 'row g', `style="text-align:left" aria-pressed="${S.set.gym === g.id}"`)}${btn('gyme:' + g.id, ic('pen'), '', `aria-label="編輯${esc(g.name)}" style="width:44px"`)}</div>`).join('')}`, rb('newgym', 'plus', '新增健身房')); },
  gyme() { const g = S.set.gyms.find(x => x.id === ui.nav.at(-1).id); if (!g) return page('健身房', ''); return page('編輯健身房', `<label class="lb">名稱<input id="gn" data-c="gname:${g.id}" maxlength="20" value="${esc(g.name)}"></label><p class="lab">有哪些器材</p>${list(EQ().map(q => btn(`eq:${g.id}:${q}`, `<span class="g">${esc(q)}</span><span class="tgl" aria-hidden="true"></span>`, 'li', `role="switch" aria-checked="${!g.off.includes(q)}"`)).join(''))}${S.set.gyms.length > 1 ? btn('delgym:' + g.id, '刪除這間健身房', 'txt full', 'style="margin-top:12px;color:var(--red)"') : ''}`); },
  set() { const s = S.set; return page('設定', `${btn('go:tips', `<span class="tan">${ic('info')}</span><b class="g">提示與技巧</b>${ic('next')}`, 'rowc one')}
    <p class="lab">帳戶</p>${list(li('go:acct', 'me', '帳戶與備份', esc(cloud.email || (bridge() ? '未登入' : ''))))}
    <p class="lab">你的裝置</p>${list(li('go:conn', 'watch', 'Apple Watch', '尚未支援'))}
    <p class="lab">自定</p>${list(li('go:fit', 'me', '你的健身個人檔案') + li('go:wkg', 'bolt', '周連續記錄') + li('go:gymp', 'house', '健身房') + li('go:lang', 'globe', '語言') + li('go:a11y', 'me', '輔助功能') + li('go:fps', 'pulse', '流暢度檢測') + fl('一週開始於', sel('s-w0', 'set:w0', [[1, '星期一'], [0, '星期日'], [6, '星期六']], s.w0, '一週開始於'), 'cal'))}
    <p class="lab">健身運動設定</p>${list(li('go:wset', 'gym', '健身運動設定') + `<div class="li">${ic('kg')}<span class="g">負重單位</span>${segs('unit', [['kg', 'kg'], ['lb', 'lb']], S.unit)}</div><div class="li">${ic('ruler')}<span class="g">距離單位</span>${segs('dist', [['km', 'km'], ['mi', 'mi']], s.dist)}</div>`)}
    <p class="lab">數據及私隱</p>${list(li('go:conn', 'heart', 'Apple 健康同步', hState()) + li('go:priv', 'lock', '私隱') + li('go:out', 'share', '匯出健身記錄數據') + li('go:inn', 'save', '匯入健身記錄數據') + (sbridge() ? li('slist', 'rep', '手機上的每日副本') : '') + li('sheet:learn', 'brain', '學習紀錄') + (real() ? '' : li('wipe', 'x', '清空紀錄，從零開始')) + li('reset', 'rep', real() ? '清除這支手機的資料' : '還原範例資料'))}
    <p class="lab">幫助</p>${list(li('go:faq', 'info', '常見問題') + li('sheet:about', 'text', '圖資來源'))}`, '', 'x'); },
  lang() { return page('語言', `${list(`<div class="li"><span class="g">應用程式語言</span><span class="sub">繁體中文</span></div>` + tog('en', '英文動作名稱'))}<p class="sub note">開啟後，動作會顯示英文名稱，例如 Barbell Bench Press。搜尋時中英文都可以用。</p>`); },
  fps() { const f = ui.fps; return page('流暢度檢測', `<section class="card" style="text-align:center"><p class="n" style="font-size:55px;line-height:1.2">${f ? f.run ? '…' : f.hz : '—'}</p><p class="sub">每秒更新次數</p>${f && !f.run ? `<p style="margin-top:12px">最慢的一格 ${f.max} 毫秒，掉了 ${f.drop} 格</p>` : ''}<div class="fpsb"><i class="${f?.run ? 'on' : ''}"></i></div></section>${btn('fps', f?.run ? '檢測中…' : '開始檢測', 'pill w full', `style="margin-top:14px"${f?.run ? ' disabled' : ''}`)}<p class="sub note">支援 ProMotion 的 iPhone 應接近 120，其他機型是 60。開啟低耗電模式或手機過熱時，系統會降低。</p>`); },
  a11y() { return page('輔助功能', `${list(tog('calm', '減少動態效果'))}<p class="sub note">開啟後，畫面會直接切換，不播放動畫。手機系統已開啟「減少動態效果」時，也會自動關閉動畫。</p>`); },
  wset() { const s = S.set; return page('健身運動設定', `<p class="lab" style="margin-top:6px">新加入的動作</p>${list(`<div class="li"><span class="g">預設組數<br><span class="sub">${s.sets} 組</span></span>${step('num1:sets', s.sets, 1, 10)}</div><div class="li"><span class="g">預設休息時間<br><span class="sub">${mmss(s.rest)}</span></span>${step('num1:rest', s.rest, 0, 600)}</div>`)}<p class="lab">訓練中</p>${list(tog('auto', '自動更新後面的組') + tog('snd', '休息結束時播放提示音') + tog('vib', '休息結束時震動') + tog('awake', '保持螢幕開啟'))}<p class="sub note">自動更新：改了一組的重量或次數，後面數值相同、還沒完成的組會一起改。提示音、震動和保持螢幕開啟要看裝置是否支援。網頁版在螢幕鎖住時不會響。</p>`); },
  priv() { return page('私隱', `<section class="card"><b>資料存在這台裝置</b><p class="sub" style="margin-top:8px">這個 App 沒有自己的伺服器。只有你登入 Google 並備份時，訓練紀錄、身體資料和照片才會存到你自己的 Google 雲端硬碟。沒有備份時，刪除 App 或清除瀏覽器資料，紀錄也會消失。</p></section><section class="card"><b>Apple 健康</b><p class="sub" style="margin-top:8px">只有你在 iPhone App 連接後才會讀寫。從 Apple 健康讀到的心率只留在這支手機，不會放進 Google 備份。讀到的體重會加進體重紀錄，所以會跟著備份。自己匯出的 JSON 檔會包含心率。</p></section>${btn('go:out', '匯出備份', 'pill full', 'style="margin-top:14px"')}`); },
  out() { const n = outHist().length; return page('匯出健身記錄數據', `<div class="cen"><span class="tan">${ic('share')}</span><h1>匯出您的<br>健身記錄數據</h1><p class="sub">資料完全屬於你，隨時可以帶走。</p></div>${list(fl('日期', sel('o-r', 'ui:outR', [[0, '所有時間'], [30, '過往 30 天'], [90, '過往 90 天'], [365, '過往 1 年']], ui.outR, '日期'), 'cal') + fl('格式', sel('o-f', 'ui:outF', [['csv', '試算表 CSV'], ['json', '完整備份 JSON']], ui.outF, '格式'), 'clip'))}<p class="sub note">${ui.outF === 'csv' ? `會匯出 ${n} 次訓練，每組一列。` : '包含全部紀錄、範本和設定，可以再匯入還原。日期範圍不適用。'}</p>${btn('outfile', '匯出檔案', 'pill w full')}${btn('outcopy', '複製內容', 'pill full', 'style="margin-top:8px"')}`); },
  inn() { return page('匯入健身記錄數據', `<div class="cen"><span class="tan">${ic('save')}</span><h1>匯入資料</h1><p class="sub">在一個地方儲存你的健身記錄</p></div><section class="card"><p class="row" style="align-items:start"><span class="blue" style="flex:none">${ic('clip')}</span><span>CSV：其他 App 匯出的紀錄，會加到現有紀錄。需要有日期和動作名稱欄位。</span></p><p class="row" style="align-items:start;margin-top:14px"><span class="blue" style="flex:none">${ic('save')}</span><span>JSON：這個 App 的完整備份，會取代目前的資料。</span></p></section><label class="pill w full" style="margin-top:18px;position:relative;cursor:pointer">選擇檔案<input type="file" id="imp" accept=".csv,.json,.txt,text/csv,application/json" class="ghost" aria-label="選擇要匯入的檔案"></label>${btn('sheet:paste', '貼上內容', 'pill full', 'style="margin-top:8px"')}`); },
  tips() { return page('提示與技巧', [['拖曳排序', '按住動作名稱，動作會收合，再上下拖曳到想要的位置。訓練中、編輯範本和編輯紀錄時都可以用。'], ['復原刪除', '刪除一組、動作、範本或紀錄後，畫面上方會出現「復原」，約 6 秒內可以按。'], ['左右滑動一組', '訓練中，在一組上向右滑可以記錄或取消，向左滑可以刪除。'], ['熱身組', '點一組最左邊的數字，可以改成熱身組。熱身組會留在紀錄裡，但不算訓練量、組數、恢復程度和個人紀錄。'], ['計算槓片', '用槓鈴的動作，點右邊的三個點，選「計算槓片」。'], ['動作備註', '點動作右邊的三個點，選「新增備註」，可以記座椅高度或握法。下次練會再出現。'], ['改用時間記錄', '點表格上方的「次數」，可以改成「時間長度」，適合棒式這類動作。'], ['組成超級組', '點動作右邊的三個點，選「加入動作，組成超級組」。'], ['讓 App 認識你的習慣', '訓練中更換動作時，選擇原因。App 之後會優先列出你常換的動作。'], ['看動作做法', '點動作的圖片，可以看肌肉、做法和相類似的運動。']].map(([a, b]) => `<section class="card"><b>${a}</b><p class="sub" style="margin-top:6px">${b}</p></section>`).join('')); },
  faq() { return page('常見問題', [['恢復程度怎麼算？', '依每次訓練練到的部位、組數和用力程度，估算疲勞，再隨時間遞減。你回答痠痛問題後，會調整該部位的速度。'], ['卡路里怎麼算？', '用訓練時間、體重和用力程度估算。沒有心率資料，所以誤差可能不小。'], ['每週 100 分怎麼算？', '達到每週目標占 60 分。練到肩膀、核心、手臂、胸部、腿部、背部六大部位占 40 分。這是這個 App 自己訂的算法。'], ['「符合」是什麼意思？', '範本會練到的部位平均恢復 80% 以上，今天適合做。'], ['換單位會改到舊紀錄嗎？', '不會。舊紀錄保留原始數值，只換算顯示。'], ['換手機或重裝 App 怎麼辦？', '先在「帳戶與備份」確認顯示「全部都已備份」。重裝後用同一個 Google 帳號登入，就會自動還原。也可以匯出完整備份 JSON，再到新裝置匯入。']].map(([q, a]) => `<details class="card"><summary><b>${q}</b></summary><p class="sub" style="margin-top:10px">${a}</p></details>`).join('')); }
};
P.bwt = () => { const L = [...S.bwl].reverse(), a = S.bwl[0], z = S.bwl.at(-1), d = L.length > 1 ? Math.round((disp(z) - disp(a)) * 10) / 10 : 0;
  return page('體重紀錄', `${list(fl(`今天的體重（${S.unit}）`, `<input id="bwt" data-c="bw" inputmode="decimal" value="${z?.day === ymd(new Date()) ? disp(z) : ''}" placeholder="${disp(S.bw)}">`))}<p class="sub note">一天記一筆，再輸入會取代當天的數字。卡路里用最新的體重估算。</p>${L.length ? `<section class="card" style="margin-top:14px"><p class="sub ltxt"></p><svg class="ch line" data-bw="1" height="190" role="img" aria-label="體重走勢"></svg>${L.length > 1 ? `<p class="sub">從 ${dayTxt(a.day)}到現在 ${d > 0 ? '+' : ''}${d} ${S.unit}</p>` : ''}</section><p class="lab">紀錄</p>${list(L.map(x => `<div class="li"><span class="g">${x.day.slice(0, 4)} 年 ${dayTxt(x.day)}${x.hk ? '<br><span class="sub">Apple 健康</span>' : ''}</span><b class="n">${disp(x)} ${S.unit}</b>${btn('delbw:' + x.day, ic('x'), '', `aria-label="刪除 ${dayTxt(x.day)}的體重" style="width:44px;color:var(--sub)"`)}</div>`).join(''))}` : ''}`); };
// Best estimated single-rep weight per exercise, newest record first.
P.prs = () => { const B = {}; for (const h of S.hist) for (const s of h.sets) { const e = e1rm(s); if (e && e > (B[s.ex]?.e || 0) + .01) B[s.ex] = { e, s, h }; } const L = Object.entries(B).sort((a, b) => b[1].h.at - a[1].h.at);
  return page('個人紀錄', L.length ? `<p class="sub note" style="margin-top:0">依估計單次最大重量，列出每個動作最好的一組。熱身組不算。</p>${L.map(([e, x]) => btn('stpr:' + e, `${thumb(e)}<span class="g"><b>${esc(exName(e))}</b><br><span class="sub">${wTxt(x.s.w)} × ${x.s.r}，${dayTxt(x.h.day)}</span></span><span style="text-align:right"><b class="n">${kgR(x.e)} ${S.unit}</b><br><span class="sub">預估 1RM</span></span>`, 'rowc one')).join('')}` : '<p class="sub" style="padding:30px 4px;text-align:center">完成有重量的訓練後，紀錄會列在這裡。</p>'); };
/* ---------- Apple Health ----------
   Only inside the iPhone app, through the `health` handler. What is connected, and what still has to be written, stays on
   this phone (key gymlog-health): permissions belong to one install, so a restored backup must not switch it on.
   Heart rate is never put in the Google backup; it is read again from Health. */
const HKEY = 'gymlog-health', hbridge = () => window.webkit?.messageHandlers?.health;
const HK0 = () => ({ on: false, wo: true, wt: true, kc: false, q: {}, no: [], at: 0, n: 0, bad: '' });
let hk = HK0(); try { hk = { ...hk, ...JSON.parse(localStorage.getItem(HKEY)) }; } catch { }
const keepHk = () => { const { busy, ...d } = hk; try { localStorage.setItem(HKEY, JSON.stringify(d)); } catch { } };
const HERR = { unavailable: '這台裝置沒有 Apple 健康', no_entitlement: '這個安裝方式沒有健康權限', denied: '沒有寫入 Apple 健康的權限', locked: '手機鎖住時無法存取，解鎖後會再試', failed: 'Apple 健康沒有回應，稍後再試' };
const hAsk = async (op, o = {}) => { const r = await hbridge().postMessage({ op, ...o }); if (!r?.ok) throw Error(r?.error || 'failed'); return r; };
const hOn = () => hk.on && !!hbridge(), hState = () => !hbridge() ? bridge() ? '無法使用' : '' : hk.on ? '已連接' : '尚未連接';
const CKIND = { tmrun: 'run', tmwalk: 'walk', bike: 'cycle', rower: 'row' };
const hKind = h => { const e = [...new Set(h.sets.map(s => s.ex))]; return e.length === 1 && CKIND[e[0]] || 'strength'; };
// Health wants energy above resting, so the resting share (1 MET) is taken off the estimate.
const hKcal = h => { const m = h.rpe <= 5 ? 3.5 : h.rpe <= 7 ? 5 : 6; return Math.round(h.kcal * (m - 1) / m); };
const hQueue = (k, v) => { if (!hOn()) return; hk.q[k] = v; keepHk(); hSoon(); };
const hWo = (h, del) => { if (h && (del ? h.hk || hk.q['w:' + h.id] : hk.wo)) hQueue('w:' + h.id, del ? 'del' : 'save'); };
const hWt = (day, del) => { if (del || hk.wt) hQueue('b:' + day, del ? 'del' : 'save'); };
async function hWrite() {
  hk.w = (await hAsk('status')).write || null;
  for (const [k, v] of Object.entries(hk.q)) {
    const id = k.slice(2), w = k[0] === 'w'; if (hNo(w ? 'workout' : 'weight')) continue;   // kept, and written once writing is allowed
    const x = w ? S.hist.find(h => h.id === id) : S.bwl.find(b => b.day === id && !b.hk);
    try {
      if (v === 'del') await hAsk(w ? 'deleteWorkout' : 'deleteWeight', w ? { id } : { day: id });
      else if (x && w) { await hAsk('saveWorkout', { id, name: x.name, start: x.at, end: Math.min(Date.now(), x.at + x.min * 6e4), kind: hKind(x), kcal: hk.kc && !hNo('energy') ? hKcal(x) : null }); x.hk = 1; }
      else if (x) await hAsk('saveWeight', { day: id, at: x.at, kg: toKg(x) });
    } catch (e) { if (e.message === 'denied') continue; throw e; }
    if (hk.q[k] === v) delete hk.q[k];
  }
}
const hNo = k => ['no', 'denied'].includes(hk.w?.[k]);   // iOS tells an app about refused writing, but not about refused reading
async function hRead() {
  const r = await hAsk('weights', { from: hk.at ? hk.at - 14 * 864e5 : +daysAgo(365) }), had = JSON.stringify(S.bwl);
  for (const x of r.list || []) { if (!(x.kg > 0) || hk.no.includes(x.day)) continue; const i = S.bwl.findIndex(b => b.day === x.day), v = { at: x.at, day: x.day, v: Math.round(x.kg * 10) / 10, u: 'kg', hk: 1 }; if (i < 0) S.bwl.push(v); else if (S.bwl[i].hk) S.bwl[i] = v; }
  S.bwl.sort((a, b) => a.at - b.at); if (had !== JSON.stringify(S.bwl)) { const l = S.bwl.at(-1); S.bw = { v: l.v, u: l.u }; }
  const p = await hAsk('profile'), s = S.set; if (!s.h && p.height) s.h = Math.round(p.height * 10) / 10; if (!s.birth && p.birth) s.birth = p.birth; if (!s.sex && p.sex) s.sex = p.sex;
  hk.n = (r.list || []).length;
}
let hT, hRun = null;
const hSync = () => hRun ||= (async () => { hk.busy = true; try { await hWrite(); await hRead(); hk.at = Date.now(); hk.bad = ''; } catch (e) { hk.bad = HERR[e.message] || HERR.failed; if (e.message === 'no_entitlement' || e.message === 'unavailable') hk.on = false; } hk.busy = false; hRun = null; keepHk(); later(); })();
const hSoon = (ms = 7000) => { clearTimeout(hT); hT = setTimeout(() => { if (hOn()) hSync(); }, ms); };   // waits until an undo is no longer possible
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S && hOn()) hSoon(1200); });
// Heart rate of one workout. The watch can hand it over late, so an empty answer is asked again for two days.
const hrAsked = {};
function hrLoad(h) { if (!hOn() || h.imp || h.hr?.n && h.hr.k === h.at + '|' + h.min || Date.now() - (hrAsked[h.id] || 0) < 6e4) return; hrAsked[h.id] = Date.now(); hAsk('heart', { from: h.at, to: Math.min(Date.now(), h.at + h.min * 6e4) }).then(r => { if (!r.n) return; h.hr = { n: r.n, avg: Math.round(r.avg), max: Math.round(r.max), min: Math.round(r.min), pts: (r.pts || []).slice(0, 600).map(([t, b]) => [Math.round((t - h.at) / 6e4), Math.round(b)]), k: h.at + '|' + h.min }; later(); }).catch(() => { }); }
const ZC = ['#9fb6f3', '#a6e3d3', '#d3f27f', '#edc07c', '#e88b7d'];
function hrCard(h) {
  const r = h.hr; if (!r?.n) return `<section class="card"><span class="sub">心率</span><p>${hOn() ? '這段時間在 Apple 健康沒有心率。訓練時戴著 Apple Watch 或心率帶，這裡就會顯示。' : hbridge() ? '連接 Apple 健康後，會顯示訓練時的心率。' : '在 iPhone App 連接 Apple 健康後，會顯示訓練時的心率。'}</p>${hbridge() && !hOn() ? btn('go:conn', '連接 Apple 健康', 'pill sm full', 'style="margin-top:12px"') : ''}</section>`;
  const m = hrMax(), Z = S.set.zones, t = [0, 0, 0, 0, 0]; if (m) for (const [, b] of r.pts) { const p = b / m * 100; if (p >= 50) t[Z.filter(z => p >= z).length]++; } const all = Math.max(1, r.pts.length);
  return `<section class="card"><h2>心率</h2><div class="tri" style="margin:14px 0"><div style="border:0;padding:0"><span>平均</span><b class="n">${r.avg}</b></div><div style="border:0"><span>最高</span><b class="n">${r.max}</b></div><div style="border:0"><span>最低</span><b class="n">${r.min}</b></div></div>${r.pts.length > 1 ? `<svg class="ch" id="hr" height="170" role="img" aria-label="訓練時的心率走勢"></svg>` : ''}${m ? `<p class="sub" style="margin:14px 0 6px">心率區間</p>${ZC.map((c, i) => `<div class="hz"><i style="background:${c}">${i + 1}</i><span class="g"><i style="width:${t[i] / all * 100}%;background:${c}"></i></span><b class="n">${t[i]} 分</b></div>`).reverse().join('')}` : `<p class="sub" style="margin-top:10px">填寫生日或最高心跳率後，會顯示心率區間。</p>${btn('go:hrz', '設定心率區間', 'pill sm full', 'style="margin-top:10px"')}`}<p class="sub" style="margin-top:12px">來自 Apple 健康，單位是每分鐘心跳次數。</p></section>`;
}
function drawHr() {
  const svg = document.getElementById('hr'), P = recOf()?.hr?.pts; if (!svg || !P?.length) return; const w = svg.clientWidth, h = 170, r = 36, b = 24, x1 = Math.max(1, P.at(-1)[0]), lo = Math.floor(Math.min(...P.map(p => p[1])) / 20) * 20, hi = Math.max(lo + 40, Math.ceil(Math.max(...P.map(p => p[1])) / 20) * 20), X = t => t / x1 * (w - r - 4), Y = v => 8 + (hi - v) / (hi - lo) * (h - b - 8);
  svg.innerHTML = [lo, (lo + hi) / 2, hi].map(v => `<path d="M0 ${Y(v)}H${w - r}" stroke="#4a4a4c"/><text x="${w - r + 6}" y="${Y(v) + 4}">${v}</text>`).join('') + `<path d="${P.map((p, i) => `${i && p[0] - P[i - 1][0] <= 5 ? 'L' : 'M'}${X(p[0])} ${Y(p[1])}`).join('')}" fill="none" stroke="var(--red)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><text x="0" y="${h - 4}">0 分</text><text x="${w - r}" y="${h - 4}" text-anchor="end">${x1} 分</text>`;
}
const htog = (k, t, d) => btn('hflag:' + k, `<span class="g">${t}${d ? `<br><span class="sub">${d}</span>` : ''}</span><span class="tgl" aria-hidden="true"></span>`, 'li', `role="switch" aria-checked="${!!hk[k]}"`);
P.conn = () => {
  const has = hbridge(), wait = Object.keys(hk.q).length;
  const card = (st, body) => `<section class="card"><div class="row"><span style="color:var(--red)">${ic('heart')}</span><b class="g">Apple 健康</b><span class="sub">${st}</span></div>${body}</section>`, p = t => `<p class="sub" style="margin-top:10px">${t}</p>`;
  const what = `<p class="lab">會讀取</p>${list(['體重：加進體重紀錄', '心率：顯示在訓練紀錄', '身高、生日、性別：填入空白的個人檔案'].map(t => `<div class="li"><span class="g">${t}</span></div>`).join(''))}<p class="lab">會寫入</p>${list(['完成的訓練', '在這裡輸入的體重', '估計熱量，預設關閉'].map(t => `<div class="li"><span class="g">${t}</span></div>`).join(''))}<p class="sub note">下一步的系統視窗可以逐項選擇。心率只留在這支手機，不會放進 Google 備份。</p>`;
  const watch = `<section class="card"><div class="row">${ic('watch')}<b class="g">Apple Watch</b><span class="sub">App 尚未支援</span></div>${p('手錶記錄到 Apple 健康的心率，手機這邊就讀得到。手錶版 App 之後再做。')}</section>`;
  if (!has) return page('Apple 健康和 Apple Watch', card(bridge() ? '無法使用' : '只限 iPhone App', p('網頁讀不到 Apple 健康，要在 iPhone App 裡連接。')) + watch);
  if (!hk.on) return page('Apple 健康和 Apple Watch', card('尚未連接', `${hk.bad ? `<p style="margin-top:10px;color:var(--orange)">${hk.bad}</p>${hk.bad === HERR.no_entitlement ? p('重新簽章時，健康權限可能被拿掉。訓練紀錄和其他功能都能照常使用。要用健康功能，可以改用保留健康權限的方式安裝。') : ''}` : ''}${btn('hon', hk.busy ? '連接中…' : hk.bad ? '再試一次' : '連接 Apple 健康', 'pill w full', `style="margin-top:14px"${hk.busy ? ' disabled' : ''}`)}`) + what + watch);
  return page('Apple 健康和 Apple Watch', card('已連接', `${p(hk.at ? `上次同步：${when(hk.at)}` : '還沒有同步')}${hk.bad ? `<p class="sub" style="color:var(--orange)">${hk.bad}</p>` : ''}${wait ? `<p class="sub">還有 ${wait} 筆等著寫入</p>` : ''}${btn('hsync', hk.busy ? '同步中…' : '立即同步', 'pill full', `style="margin-top:14px"${hk.busy ? ' disabled' : ''}`)}`)
    + (hk.at && !hk.n ? `<div class="ban"><b>沒有讀到體重</b><p class="sub">可能還沒有體重資料，也可能沒有允許讀取。iOS 不會告訴 App 是哪一種。可以到 iPhone 的「設定 → App → 健身紀錄 → 健康」檢查這個 App。</p></div>` : '')
    + (no => no.length ? `<div class="ban"><b>沒有寫入權限</b><p class="sub">${no.join('、')}不會寫進 Apple 健康。可以到 iPhone 的「設定 → App → 健身紀錄 → 健康」打開，等待中的紀錄會自動補寫。</p></div>` : '')([['workout', 'wo', '訓練'], ['weight', 'wt', '體重'], ['energy', 'kc', '估計熱量']].filter(([k, f]) => hk[f] && hNo(k)).map(x => x[2]))
    + `<p class="lab">寫入 Apple 健康</p>${list(htog('wo', '完成的訓練') + htog('wt', '輸入的體重') + htog('kc', '估計熱量', '會計入活動熱量'))}<p class="sub note">熱量是用時間、體重和用力程度估算的。訓練時戴著 Apple Watch，手錶已經會記錄熱量，建議不要開。只有連接之後的新紀錄會寫入。</p>${btn('hoff', '停止連接', 'txt full', 'style="color:var(--red)"')}` + watch);
};
const EQ = () => [...new Set(Object.values(EXERCISES).map(e => e[1]))];
const outHist = () => +ui.outR ? inDays(+ui.outR) : S.hist;

/* ---------- Google account ----------
   The iPhone shell signs in and talks to Google Drive; the page only sends requests and never sees a token.
   Requests: status, signIn, signOut, info, list, load {id}, save {text, rev}. `rev` is the version this phone last saw,
   so a newer backup is never overwritten without asking. Backups are normal files in the person's own Drive, one per day,
   so they outlive the app. A phone with fewer records than the cloud is never backed up without asking. */
const CKEY = 'gymlog-cloud';
let cloud = { email: '', rev: '', at: 0, sum: '', n: 0, state: '' }; try { cloud = { ...cloud, ...JSON.parse(localStorage.getItem(CKEY)), state: '' }; } catch { }
const keepCloud = () => { const { state, found, ...c } = cloud; try { localStorage.setItem(CKEY, JSON.stringify(c)); } catch { } };
const CERR = { bad: '雲端的備份讀不出來', cancelled: '已取消', offline: '沒有網路，稍後再試', expired: '登入已過期，請重新登入', not_configured: '還沒有設定 Google 用戶端 ID', drive_off: '還沒有啟用 Google Drive API', denied: '沒有允許存取雲端硬碟，無法備份' };
const cloudAsk = async (op, o = {}) => { const r = await bridge().postMessage({ op, ...o }); if (!r?.ok) throw Error(r?.error || 'failed'); return r; };
const cloudFail = e => { if (e.message === 'expired') { cloud.email = ''; keepCloud(); } toast(CERR[e.message] || 'Google 備份沒有成功，稍後再試'); };
const backupText = () => { const { W, edit, rec, rv, ...d } = S; return JSON.stringify({ ...d, hist: d.hist.map(({ hr, ...h }) => h) }); };
const sumOf = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return t.length + '-' + h; };
async function cloudDo(state, f) { if (cloud.state) return; cloud.state = state; render(); try { await f(); } catch (e) { cloudFail(e); } cloud.state = ''; keepCloud(); render(); }
const dirty = () => !!cloud.email && sumOf(backupText()) !== cloud.sum;
async function cloudSave(force, quiet) {
  const text = backupText(), sum = sumOf(text), n = S.hist.length; if (quiet && sum === cloud.sum) return;
  if (!force && cloud.rev && n < cloud.n - 2) { cloud.found = cloud.at || 1; if (!quiet || !ui.sheet) open('cloud'); return; }
  const r = await cloudAsk('save', { text, rev: force ? null : cloud.rev }); if (r.conflict) { cloud.found = r.at || 1; if (!quiet || !ui.sheet) open('cloud'); return; }
  cloud.rev = r.rev; cloud.at = Date.now(); cloud.sum = sum; cloud.n = n; cloud.found = 0; cloud.bad = ''; keepCloud(); if (!quiet) toast('已備份到 Google');
}
const readBackup = t => { let o; try { o = JSON.parse(t); } catch { throw Error('bad'); } if (!Array.isArray(o.hist) || !Array.isArray(o.tpls)) throw Error('bad'); return o; };
const bare = t => JSON.stringify([t.name, t.blocks.map(b => [b.sets, b.rest, b.drop, b.items.map(i => [i.ex, i.w, i.r])])]);   // a template without its ids
// Nothing was recorded or changed here yet, for example right after a reinstall.
const untouched = () => { const o = fresh(), k = x => JSON.stringify([x.tpls.map(bare), { ...x.set, cloud: 0, gym: 0, gyms: x.set.gyms.map(g => [g.name, g.off]), goals: x.set.goals.map(g => [g.n, g.by]) }, x.bw, x.unit]), m = S, t = (S = o, fix(), k(S)); S = m; return !S.hist.length && !S.W && !S.bwl.length && !Object.keys(S.exn).length && !Object.keys(S.custom).length && !S.name && k(S) === t; };
// Keep every record from both sides. Where both have the same one, this phone wins.
function merge(o) {
  const by = (a, b, k = 'id') => [...new Map([...a, ...b].map(x => [x[k], x])).values()], mine = new Set(S.tpls.map(bare));
  S.hist = by(o.hist, S.hist).sort((a, b) => a.at - b.at); S.tpls = by(o.tpls.filter(t => S.tpls.some(x => x.id === t.id) || !mine.has(bare(t))), S.tpls); S.custom = { ...o.custom, ...S.custom }; S.learn = { ...o.learn, ...S.learn }; S.fac = { ...o.fac, ...S.fac }; S.exn = { ...o.exn, ...S.exn }; S.bwl = by(o.bwl || [], S.bwl, 'day').sort((a, b) => a.at - b.at); if (S.bwl.length) { const l = S.bwl.at(-1); S.bw = { v: l.v, u: l.u }; } S.name ||= o.name || '';
  const f = o.set?.fav || []; S.set.fav = [...new Set([...f, ...S.set.fav])]; S.set.col = { ...o.set?.col, ...S.set.col }; for (const k of ['sex', 'birth', 'h', 'hr', 'exp']) S.set[k] ||= o.set?.[k] || S.set[k]; for (const k of ['aim', 'avoid', 'no', 'hide']) if (!S.set[k].length) S.set[k] = o.set?.[k] || []; fix();
}
function takeBackup(o, r) { const W = S.W, on = S.set.cloud, rv = S.rv; S = o; S.rv = rv; S.W = W || null; S.edit = S.rec = null; fix(); S.set.cloud = on; seen(r, o.hist.length); cloud.sum = sumOf(backupText()); }
const seen = (r, n) => { cloud.rev = r.rev; cloud.at = r.at || Date.now(); cloud.n = n; cloud.found = 0; };
let cloudT; const cloudSoon = (ms = 3000) => { if (!S?.set.cloud || !cloud.email || cloud.found || !bridge()) return; clearTimeout(cloudT); cloudT = setTimeout(async () => { if (cloud.state) return cloudSoon(); if (!dirty()) return; const was = cloud.at + (cloud.bad || ''); try { await cloudSave(false, true); } catch (e) { cloud.bad = CERR[e.message] || '備份沒有成功'; if (e.message !== 'offline') cloudFail(e); } if (cloud.found || ui.nav.at(-1)?.k === 'acct' && was !== cloud.at + (cloud.bad || '')) render(); }, ms); };
document.addEventListener('visibilitychange', () => { if (S) cloudSoon(document.visibilityState === 'hidden' ? 0 : 1500); }); window.addEventListener('online', () => cloudSoon(500));
const cloudLine = () => cloud.found ? '需要你選擇' : dirty() ? cloud.bad ? `還沒備份：${cloud.bad}` : '有變更還沒備份' : '全部都已備份';
P.acct = () => {
  const on = !!cloud.email, busy = cloud.state, B = (a, t, c = '') => btn(a, t, `pill full ${c}`, `style="margin-top:8px" ${busy ? 'disabled' : ''}`);
  if (!bridge()) return page('帳戶與備份', `<section class="card"><b>Google 登入</b><p class="sub" style="margin-top:8px">Google 登入和雲端備份只能在 iPhone App 裡使用。${site() ? '這裡的' : '網頁原型的'}資料存在這個瀏覽器。</p></section>${site() ? '<section class="card"><b>請定期匯出備份</b><p class="sub" style="margin-top:8px">刪除主畫面的 App 或清除網站資料後，紀錄會消失。請選「完整備份 JSON」，把檔案存到「檔案」App 或雲端硬碟。換手機或改用 iPhone App 時，用「匯入健身記錄數據」就能還原。</p></section>' : ''}${btn('outjson', '匯出備份檔案', 'pill full', 'style="margin-top:14px"')}`);
  if (!on) return page('帳戶與備份', `<div class="cen"><span class="tan">${ic('save')}</span><h1>備份你的健身記錄</h1><p class="sub">備份會存到你自己的 Google 雲端硬碟。刪除 App 或換手機後，用同一個帳號登入就能還原。</p></div>${B('gin', busy ? '登入中…' : '使用 Google 登入', 'w')}<p class="sub note">不登入也能使用全部功能，但刪除 App 後，這支手機上的資料會消失。</p>`);
  return page('帳戶與備份', `<section class="card row"><span class="av">G</span><div class="g"><b>${esc(cloud.email)}</b><p class="sub">${cloud.at ? `上次備份：${when(cloud.at)}，${cloud.n} 次訓練` : '還沒有備份'}</p><p class="sub" id="cline" style="color:${dirty() || cloud.found ? 'var(--orange)' : 'var(--ok)'}">${cloudLine()}</p></div></section>${cloud.found ? `<div class="ban" style="margin-top:14px"><b>雲端的備份和這支手機不同</b><p class="sub">請先選擇要保留哪一份，自動備份才會繼續。</p><div class="wrap">${btn('sheet:cloud', '選擇', 'pill sm')}</div></div>` : ''}<p style="height:14px"></p>${list(tog('cloud', '自動備份'))}<p class="sub note">有變更時，幾秒內會自動備份。沒有網路時，連上後再補。進行中的訓練要儲存後才會備份。</p>${B('gsave', busy === 'save' ? '備份中…' : '立即備份', 'w')}${B('glist', busy === 'load' ? '讀取中…' : '從雲端還原')}<p class="sub note">備份放在雲端硬碟的「健身紀錄備份」資料夾，每天一份，保留最近 10 份。請不要刪除這個資料夾。刪除 App 前，先確認上面顯示「全部都已備份」。</p>${btn('gout', '登出', 'txt full', `style="margin-top:12px;color:var(--red)" ${busy ? 'disabled' : ''}`)}`);
};

/* ---------- export and import ---------- */
function toCSV() {
  const q = v => { v = String(v ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }, R = [['日期', '開始時間', '訓練名稱', '訓練分鐘', 'RPE', '估計大卡', '動作', '英文名稱', '組', '次數', '重量', '重量單位', '時間長度（秒）', '距離（km）', '休息（秒）', '說明', '筆記', '組別']];
  for (const h of outHist()) { const n = {}; for (const s of h.sets) { n[s.ex] = (n[s.ex] || 0) + 1; const d = new Date(h.at); R.push([h.day, `${pad(d.getHours())}:${pad(d.getMinutes())}`, h.name, h.min, h.rpe, h.kcal, exZh(s.ex), exEn(s.ex), n[s.ex], s.r || '', s.w.v, s.w.u, s.d ?? '', s.km ?? '', s.rest ?? '', h.desc, h.note, s.wu ? '熱身' : '']); } }
  return '\ufeff' + R.map(r => r.map(q).join(',')).join('\r\n');
}
const outData = () => ui.outF === 'csv' ? [`gym-log-${ymd(new Date())}.csv`, toCSV(), 'text/csv'] : [`gym-log-${ymd(new Date())}.json`, JSON.stringify(S), 'application/json'];
function parseCSV(t) {
  t = t.replace(/^\ufeff/, ''); const l0 = t.split('\n')[0], sep = [',', ';', '\t'].sort((a, b) => l0.split(b).length - l0.split(a).length)[0], R = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); R.push(r); r = []; c = ''; } else c += x; }
  if (c || r.length) { r.push(c.replace(/\r$/, '')); R.push(r); } return R.filter(x => x.some(Boolean));
}
const pdate = (d, t) => { d = String(d).trim(); const m = d.match(/^(\d{4})[-/.年 ]+(\d{1,2})[-/.月 ]+(\d{1,2})日?[T ]*(?:(\d{1,2}):(\d{2}))?/), k = String(t || '').match(/(\d{1,2}):(\d{2})/); if (m) return +new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? k?.[1] ?? 18), +(m[5] ?? k?.[2] ?? 0)); const x = new Date(d); return isNaN(x) ? null : +x; };
const pmin = v => { v = String(v || '').trim(); if (!v) return null; const h = v.match(/(\d+)\s*(h|時|小時)/i), m = v.match(/(\d+)\s*(m|分)/i); if (h || m) return (+h?.[1] || 0) * 60 + (+m?.[1] || 0); if (/^\d+:\d+(:\d+)?$/.test(v)) { const p = v.split(':').map(Number); return p.length === 3 ? p[0] * 60 + p[1] : p[0]; } const n = parseFloat(v); return isFinite(n) ? Math.round(n > 400 ? n / 60 : n) : null; };
const norm = s => String(s).toLowerCase().replace(/[\s\-_()（）.,'']/g, '');
const GUESS = [[/curl.*leg|leg.*curl|腿後|腿彎舉/i, 'hamstring'], [/calf|提踵|小腿/i, 'calves'], [/squat|leg|lunge|深蹲|腿|弓步/i, 'quadriceps'], [/tricep|pushdown|三頭/i, 'triceps'], [/shoulder|lateral|overhead|肩|側平舉|前平舉/i, 'deltoids'], [/bench|chest|fly|pec|胸|飛鳥|臥推/i, 'chest'], [/curl|bicep|二頭|彎舉/i, 'biceps'], [/row|pull|lat|back|划船|下拉|引體|背/i, 'upperBack'], [/hip|glute|臀/i, 'gluteal'], [/dead|硬舉/i, 'hamstring'], [/run|walk|tread|bike|cycl|跑|走|車/i, 'quadriceps'], [/crunch|ab|plank|twist|腹|棒式|轉體|抬腿/i, 'abs']];
function readCSV(text) {
  const R = parseCSV(text), H = (R.shift() || []).map(x => x.trim()), f = (...re) => { for (const r of re) { const i = H.findIndex(h => r.test(h)); if (i >= 0) return i; } return -1; };
  const c = { d: f(/^日期$|^date/i, /start.?time|開始時間/i, /date|日期/i), t: f(/^(start.?)?time$|開始時間/i), n: f(/workout.?name|訓練名稱|健身.*名稱/i, /^title$|^workout$/i), m: f(/workout.*duration|訓練分鐘/i, /^duration$/i), rp: f(/^rpe$/i), e: f(/exercise.*(name|title)|^動作|運動名稱/i, /^exercise$|^運動$/i), r: f(/^reps|^次數|repetition/i), w: f(/^weight(?!.*unit)|^重量(?!單位)/i, /weight|重量/i), u: f(/weight.*unit|重量單位|^unit/i), s: f(/seconds|時間長度|set.*duration/i), k: f(/distance|距離/i), rs: f(/^rest|^休息/i), wu: f(/^組別|set.?type|warm/i), nt: f(/^筆記/), ds: f(/^說明/) };
  if (c.d < 0 || c.e < 0) return { bad: H };
  const by = {}, made = {}, g = (r, k) => c[k] < 0 ? '' : r[c[k]] || '', num = v => { const n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) && n >= 0 ? n : 0; }, names = {}; for (const e of allEx()) { names[norm(exZh(e))] = e; if (exEn(e)) names[norm(exEn(e))] = e; }
  const unit = /lb/i.test(H[c.w]) ? 'lb' : /kg/i.test(H[c.w]) ? 'kg' : null, mi = /mi/i.test(H[c.k] || ''), meter = /meter|公尺/i.test(H[c.k] || ''); let skip = 0;
  for (const r of R) {
    const at = pdate(g(r, 'd'), g(r, 't')), en = g(r, 'e').trim(); if (!at || !en) { skip++; continue; }
    const k = norm(en); let id = names[k]; if (!id) { id = names[k] = 'c' + uid(); const m = GUESS.find(x => x[0].test(en)); made[id] = [en.slice(0, 40), '自訂', m ? [m[1]] : [], [], 0, '']; }
    const w = (by[at + g(r, 'n')] ||= { id: uid(), day: ymd(new Date(at)), at, name: g(r, 'n').trim() || '匯入的訓練', tpl: null, min: pmin(g(r, 'm')), rpe: clamp(Math.round(num(g(r, 'rp'))) || 6, 1, 10), ...(g(r, 'nt') ? { note: g(r, 'nt') } : {}), ...(g(r, 'ds') ? { desc: g(r, 'ds') } : {}), imp: true, sets: [] });
    const reps = Math.round(num(g(r, 'r'))), sc = num(g(r, 's')), dist = num(g(r, 'k')); if (!reps && !sc && !dist) { skip++; continue; }
    w.sets.push({ ex: id, w: { v: num(g(r, 'w')), u: /lb/i.test(g(r, 'u')) ? 'lb' : /kg/i.test(g(r, 'u')) ? 'kg' : unit || S.unit }, r: reps, ...(sc ? { d: Math.round(sc) } : {}), ...(dist ? { km: Math.round((meter ? dist / 1000 : mi ? dist * 1.609344 : dist) * 100) / 100 } : {}), ...(g(r, 'rs') !== '' ? { rest: Math.round(num(g(r, 'rs'))) } : {}), ...(/^(w|true|1)$|warm|熱身/i.test(g(r, 'wu').trim()) ? { wu: 1 } : {}) });
  }
  const have = new Set(S.hist.map(h => Math.floor(h.at / 6e4) + h.name)), all = Object.values(by).filter(h => h.sets.length), L = all.filter(h => !have.has(Math.floor(h.at / 6e4) + h.name)); for (const h of L) { h.min ||= Math.max(10, h.sets.length * 3); h.kcal = kcal(h.min, h.rpe, toKg(S.bw)); }
  const used = new Set(L.flatMap(h => h.sets.map(s => s.ex)));
  return { L: L.sort((a, b) => a.at - b.at), made: Object.fromEntries(Object.entries(made).filter(([k]) => used.has(k))), dup: all.length - L.length, skip };
}
async function importFile(file) {
  if (!file) return; const t = await file.text().catch(() => ''); if (!t.trim()) return toast('讀不到這個檔案'); importText(t);
}
function importText(t) {
  if (/^\s*\{/.test(t)) { try { const o = JSON.parse(t); if (!Array.isArray(o.hist) || !Array.isArray(o.tpls)) throw 0; ui.imp = { json: o }; open('imp'); render(); } catch { toast('備份內容不完整，或不是這個 App 的備份'); } return; }
  const r = readCSV(t); ui.imp = r; open('imp'); render();
}

/* ---------- sheets ---------- */
const box = (t, h) => `<div class="sh" role="dialog" aria-modal="true" aria-label="${t}"><header><h2>${t}</h2>${rb('close', 'x', '關閉')}</header>${h}</div>`;
const popm = L => { const [y, x, w] = ui.pr || [60, 380, 402]; return `<div class="sh popm" role="dialog" aria-modal="true" aria-label="選單" style="top:${y}px;${x > w * .75 ? `right:${Math.max(10, w - x)}px` : `left:${Math.max(10, x - 150)}px`}">${L.map(o => o ? btn(o[0], `${o[1] ? ic(o[1]) : '<span style="width:24px"></span>'}<span class="g">${o[2]}</span>`, 'li') : '<hr>').join('')}</div>`; };
const exRow = (a, e, r = '') => btn(a, `${thumb(e)}<span class="g"><b>${esc(exName(e))}</b><br><span class="sub">${esc(exInfo(e)[1])}，${exInfo(e)[2].map(x => MUSCLES[x]).join('、')}</span></span><span class="sub">${r}</span>`, 'li');
const pickList = q => allEx().filter(e => (!q || (exInfo(e)[0] + exEn(e) + exInfo(e)[1]).toLowerCase().includes(q.toLowerCase())) && (!ui.sheet.m || (ui.sheet.m === 'fav' ? S.set.fav.includes(e) : exInfo(e)[2].includes(ui.sheet.m)))).map(e => exRow('choose:' + e, e)).join('') || '<p style="padding:12px 0">找不到這個動作，可以在下方新增。</p>';
const RPE = ['', '非常輕鬆', '很輕鬆', '輕鬆', '有點感覺', '中等', '有點吃力', '吃力，還能再做 3 下', '很吃力，還能再做 2 下', '非常吃力，還能再做 1 下', '完全力竭'];
const finMin = () => ui.sheet.min || Math.max(1, Math.round((ui.sheet.at - S.W.start) / 6e4));
const wfields = () => `<div class="ln"><label>訓練名稱<input id="wn" data-c="wname" maxlength="40" value="${esc(S.W.name)}"></label></div><label class="ta">${ic('lock')}<textarea id="wt" data-c="wnote" maxlength="1000" aria-label="私人筆記" placeholder="私人筆記…">${esc(S.W.note || '')}</textarea></label>`;
const SHEETS = {
  pick: () => box(ui.sheet.to ? '選擇動作' : '運動資料庫', `<input id="q" placeholder="搜尋動作或器材" aria-label="搜尋動作或器材" value="${esc(ui.sheet.q || '')}"><div class="chips">${btn('pm:', '全部', '', `aria-pressed="${!ui.sheet.m}"`)}${btn('pm:fav', '收藏', '', `aria-pressed="${ui.sheet.m === 'fav'}"`)}${Object.entries(MUSCLES).map(([k, v]) => btn('pm:' + k, v, '', `aria-pressed="${ui.sheet.m === k}"`)).join('')}</div><div id="plist">${pickList(ui.sheet.q)}</div>
    ${btn('newex', ic('plus') + '新增自定健身運動', 'pill full', 'style="margin-top:14px"')}`),
  swap: () => { const { k0: k, i } = ui.sheet, it = S.W.blocks[k].items[i]; return box('換動作', `<p class="sub">依你的習慣排序。接上手錶後，會再加入手腕動作訊號。</p>${rank(it.ex).slice(0, 3).map(e => exRow('why:' + e, e, learned(it.ex, e) ? `換過 ${learned(it.ex, e)} 次` : '相同部位')).join('')}${btn('pick:swap', '從全部動作選', 'pill full', 'style="margin-top:12px"')}`); },
  why: () => { const { k0: k, i, to } = ui.sheet; return box(`換成${esc(exName(to))}`, `<p style="margin-bottom:12px">為什麼要換？這會決定 App 學到什麼。</p>${btn(`swapto:${k}:${i}:${to}:habit`, '我改做別的', 'pill w full')}<p class="sub" style="margin:6px 4px 16px">例如器材被占用。會記成你的習慣。</p>${btn(`swapto:${k}:${i}:${to}:wrong`, 'App 認錯動作', 'pill full')}<p class="sub" style="margin:6px 4px 0">我本來就在做這個。會用來修正辨識。</p>`); },
  tune: () => {
    const { c, k0: k } = ui.sheet, L = blkList(c), b = L[k], one = b.items.length === 1, li = (a, t, x = '') => btn(a, `<span class="g">${t}</span>`, 'li', x);
    return box('調整', `${b.items.map((it, i) => `<div class="li" style="border:0">${thumb(it.ex, 's')}<b class="g">${esc(exName(it.ex))}</b>${btn(c === 'w' ? `swap:${k}:${i}` : `pick:${c}:${k}:${i}`, '更換', 'txt')}${btn(`rm:${c}:${k}:${i}`, '移除', 'txt', 'style="color:var(--red)"')}</div>`).join('')}
    ${one && c !== 'h' ? seg(`drop:${c}:${k}`, [['0', '一般組'], ['1', '遞減組']], b.drop ? '1' : '0') : ''}${b.drop && one ? `<div class="ln">${field('dn', b.drop.n, `dn:${c}:${k}`, '遞減次數')}${field('dp', b.drop.pct, `dp:${c}:${k}`, '每次降 %')}<label>套用在<select id="da" data-c="da:${c}:${k}"><option value="0" ${b.drop.all ? '' : 'selected'}>最後一組</option><option value="1" ${b.drop.all ? 'selected' : ''}>每一組</option></select></label></div>` : ''}
    <section style="margin-top:10px">${b.items.map(it => li('exn:' + it.ex, `${S.exn[it.ex] ? '編輯' : '新增'}備註${one ? '' : `：${esc(exName(it.ex))}`}`)).join('')}${b.items.some(it => /槓/.test(exInfo(it.ex)[1])) ? li(`plate:${c}:${k}`, '計算槓片') : ''}${li(`addto:${c}:${k}`, one ? '加入動作，組成超級組' : '超級組再加一個動作')}${k < L.length - 1 ? li(`join:${c}:${k}`, `和「${L[k + 1].items.map(i => esc(exName(i.ex))).join(' + ')}」合併成超級組`) : ''}${one ? '' : li(`split:${c}:${k}`, '拆開超級組')}${b.sets > 1 ? li(`rmset:${c}:${k}:${b.sets - 1}`, '刪除最後一組') : ''}${k ? li(`mv:${c}:${k}:-1`, '往上移') : ''}${k < L.length - 1 ? li(`mv:${c}:${k}:1`, '往下移') : ''}</section>${btn('close', '完成', 'pill w full', 'style="margin-top:12px"')}`);
  },
  suggest: () => { const used = S.W ? S.W.blocks.flatMap(b => b.items.map(i => i.ex)) : [], hit = new Set(used.flatMap(e => exInfo(e)[2])), R = ready().filter(([m, r]) => r >= 80 && !hit.has(m)).slice(0, 4), A = active(), l = A && lastSet(A.c.it.ex), up = l && l.w.v && l.r && !timed(A.c.it.ex) && l.r >= A.c.r && Math.abs(toKg(l.w) - toKg(A.c.w)) < .01;
    return box('建議', `${up ? `<div class="ban"><b>${esc(exName(A.c.it.ex))}可以加重</b><p class="sub">上次 ${wTxt(l.w)} 做到 ${l.r} 下，這次試 ${wTxt(stepW(A.c.w, 1))}。</p><div class="wrap">${btn('heavier', '套用', 'pill sm')}</div></div>` : ''}<p class="sub">這些部位已恢復，今天還沒排到。</p>${R.map(([m, r]) => (e => e ? exRow('addex:' + e, e, `恢復 ${r}%`) : '')(usual(m, used))).join('') || '<p style="padding:12px 0">目前沒有其他建議。</p>'}`); },
  coach: () => { const G = ready(), lo = MAIN.map(m => [m, recovery(m)]).sort((a, b) => a[1] - b[1]).filter(x => x[1] < 80).slice(0, 3), names = a => a.map(x => MUSCLES[x[0]]).join('、'), few = G.filter(x => x[2] < 6 && x[1] >= 80).slice(0, 3);
    return box('教練', `<p class="sub">依你的紀錄計算，僅供參考。</p><div class="ban" style="margin-top:12px"><b>適合今天練</b><p>${names(G.filter(x => x[1] >= 80).slice(0, 4)) || '建議休息一天'}</p></div>${lo.length ? `<div class="ban"><b>先讓它休息</b><p>${lo.map(([m, r]) => `${MUSCLES[m]} ${r}%`).join('、')}</p></div>` : ''}${few.length ? `<div class="ban"><b>最近 7 天練得較少</b><p>${few.map(x => `${MUSCLES[x[0]]} ${x[2]} 組`).join('、')}</p></div>` : ''}${btn('auto', ic('star') + '自動安排今天的訓練', 'pill pu full')}`); },
  dayw: () => box(dayTxt(ui.sheet.d), S.hist.filter(h => h.day === ui.sheet.d).map(h => btn('wo:' + h.id, `<span class="g"><b>${esc(h.name)}</b><br><span class="sub">${hm(h.min)}，${volTxt(vol(h))} ${S.unit}</span></span>${ic('next')}`, 'li')).join('')),
  tpl: () => { const t = S.tpls.find(x => x.id === ui.sheet.id), l = tplLast(t); return box(esc(t.name), `<p class="sub">${l ? `上次：${ago(l)}，` : ''}恢復程度 ${tplRec(t)}%${(t.tags || []).length ? `，${t.tags.map(esc).join('、')}` : ''}</p>${t.blocks.map(b => `${kindTxt(b) ? `<span class="tag" style="padding-left:0">${kindTxt(b)}</span>` : ''}${b.items.map(i => `<div class="li">${thumb(i.ex, 's')}<b class="g">${esc(exName(i.ex))}</b><span class="sub">${b.sets} 組</span></div>`).join('')}`).join('')}<p style="height:12px"></p>${btn('start:' + t.id, '開始訓練', 'pill w full')}<div class="two" style="margin-top:8px">${btn('edit:' + t.id, '編輯', 'pill')}${btn('dup:' + t.id, '複製', 'pill')}</div>`); },
  tagf: () => { const T = [...new Set(S.tpls.flatMap(t => t.tags || []))]; return box('依標籤篩選', `<div class="wrap">${btn('tt:', '全部', `pill sm ${ui.tt ? '' : 'w'}`)}${T.map((x, i) => btn('tt:' + i, esc(x), `pill sm ${ui.tt === x ? 'w' : ''}`)).join('')}</div>${T.length ? '' : '<p class="sub" style="margin-top:12px">還沒有標籤。編輯範本時可以加上。</p>'}`); },
  musf: () => box('肌肉群組', `<div class="wrap">${btn('tm:', '所有肌肉群組', `pill sm ${ui.tm ? '' : 'w'}`)}${Object.entries(MUSCLES).map(([k, v]) => btn('tm:' + k, v, `pill sm ${ui.tm === k ? 'w' : ''}`)).join('')}</div>`),
  sortf: () => box('排序', Object.entries(SORT).map(([k, v]) => btn('ts:' + k, `<span class="g">${v[0]}</span>${ui.ts === k ? ic('tick') : ''}`, 'li')).join('')),
  rpe: () => box('自覺用力程度', `<div class="rpe">${RT.slice(1).map((_, i) => btn('recrpe:' + (i + 1), i + 1, '', `aria-pressed="${S.rec.rpe === i + 1}"`)).join('')}</div><p style="text-align:center">${RPE[S.rec.rpe]}</p>${btn('close', '完成', 'pill w full', 'style="margin-top:14px"')}`),
  profile: () => box('個人資料', `<div class="ln">${field('pn', S.name || '', 'name', '名稱', 'maxlength="16"')}${field('bw', disp(S.bw), 'bw', `體重 ${S.unit}`)}</div><p class="sub" style="margin-bottom:14px">體重用來估算卡路里。</p>${btn('close', '完成', 'pill w full')}`),
  learn: () => { const L = Object.entries(S.learn).flatMap(([a, o]) => Object.entries(o).map(([b, n]) => [a, b, n])), F = Object.entries(S.fac).filter(x => Math.abs(x[1] - 1) > .001);
    return box('學習紀錄', L.map(([a, b, n]) => `<div class="li"><span class="g">${esc(exName(a))} → <b>${esc(exName(b))}</b><br><span class="sub">${[n.habit && `改做別的 ${n.habit} 次`, n.wrong && `修正辨識 ${n.wrong} 次`].filter(Boolean).join('，')}</span></span>${btn(`forget:${a}:${b}`, '忘記', 'txt')}</div>`).join('') + F.map(([m, v]) => `<div class="li"><span class="g">${MUSCLES[m]}恢復速度<br><span class="sub">比預設${v < 1 ? '快' : '慢'} ${Math.round(Math.abs(1 - v) * 100)}%</span></span></div>`).join('') + (L.length || F.length ? btn('resetlearn', '重設學習', 'txt full', 'style="color:var(--red)"') : '<p class="sub">訓練時更換動作，或回答痠痛問題後，學到的內容會列在這裡。</p>')); },
  plus: () => popm([['blank', 'lift', '開始空白體能訓練'], ['auto', 'star', '生成運動'], ['past', 'hist', '記錄過往的健身運動'], null, ['newtpl', 'clip', '新增範本'], ['newex', 'tune', '新增自定健身運動']]),
  col: () => popm([['col2:r', timed(ui.sheet.ex) ? '' : 'tick', '次數'], ['col2:d', timed(ui.sheet.ex) ? 'tick' : '', '時間長度']]),
  exmenu: () => { const e = ui.sheet.id; return popm([['exn:' + e, 'pen', S.exn[e] ? '編輯備註' : '新增備註'], ...(S.W && !S.edit && !S.rec ? [['addnow:' + e, 'plus', '加入目前的訓練']] : [['startex:' + e, 'lift', '用這個動作開始訓練']]), ['noex:' + e, S.set.no.includes(e) ? 'plus' : 'minus', S.set.no.includes(e) ? '恢復推薦' : '不再推薦這個動作'], ...(S.custom[e] ? [['newex:' + e, 'pen', '編輯'], ['delex:' + e, 'x', '刪除']] : [])]); },
  full: () => box('儲存空間不足', `<p style="margin-bottom:16px">剛才的變更還沒存到這台裝置，關閉後會消失。請先匯出完整備份，再移除一些訓練照片。</p>${btn('go:out', '匯出備份', 'pill w full')}${btn('close', '稍後再說', 'txt full')}`),
  paste: () => box('貼上內容', `<p class="sub" style="margin-bottom:10px">在原本的 App 選「完整備份 JSON」，按「複製內容」，再貼到這裡。也可以貼上 CSV。</p><label class="ta">${ic('clip')}<textarea id="pst" aria-label="備份內容" placeholder="貼上內容…" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></label>${btn('pasteok', '繼續', 'pill w full', 'style="margin-top:14px"')}`),
  exn: () => box('動作備註', `<p class="sub" style="margin-bottom:10px">${esc(exName(ui.sheet.e))}。每次練這個動作都會顯示，例如座椅高度或握法。</p><label class="ta">${ic('pen')}<textarea id="exn" data-f="n" maxlength="200" aria-label="動作備註" placeholder="輸入備註…">${esc(ui.sheet.n)}</textarea></label>${btn('exnok', '儲存', 'pill w full', 'style="margin-top:14px"')}`),
  plate: () => { const lb = S.unit === 'lb', bar = S.set[lb ? 'barl' : 'bark'], v = ui.sheet.v, P = lb ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25], out = []; let left = (v - bar) / 2; for (const p of P) while (left >= p - .001) { out.push(p); left -= p; } const got = bar + 2 * out.reduce((a, x) => a + x, 0), B = lb ? [45, 35, 25, 15, 0] : [20, 15, 10, 7.5, 0];
    return box('計算槓片', `<div class="ln"><label>總重量 ${S.unit}<input id="plv" data-c="plv" inputmode="decimal" value="${v}"></label><label>槓的重量 ${S.unit}${sel('plb', 'plb', B.map(x => [x, x || '沒有槓']), bar, '槓的重量')}</label></div><div class="two" style="margin:4px 0 16px">${btn('plv:' + -inc(), '−' + inc(), 'pill sm')}${btn('plv:' + inc(), '+' + inc(), 'pill sm')}</div>
    <p class="sub">每邊由內到外</p><div class="pls" role="img" aria-label="每邊 ${out.join('、') || '不放槓片'}">${out.map(p => `<i style="height:${44 + 60 * p / P[0]}px">${p}</i>`).join('') || `<p>${v < bar ? '比槓還輕。' : '不用放槓片。'}</p>`}</div>${v > bar && Math.abs(got - v) > .01 ? `<p class="sub">現有槓片湊不到 ${v}，最接近的較輕重量是 ${got} ${S.unit}。</p>` : ''}<p class="sub" style="margin-top:10px">以常見槓片計算：${P.join('、')} ${S.unit}。</p>`); },
  cloud: () => box('雲端已經有備份', `<p style="margin-bottom:16px">${cloud.found > 1 ? `備份時間：${when(cloud.found)}。` : ''}這支手機有 ${S.hist.length} 次訓練。</p>${btn('gmerge', '合併兩邊的紀錄', 'pill w full')}<p class="sub" style="margin:6px 4px 14px">兩邊的訓練、範本和自定動作都會保留。</p>${btn('gload', '只用雲端的備份', 'pill full')}<p class="sub" style="margin:6px 4px 14px">這支手機目前的資料會被取代。</p>${btn('gforce', '只用這支手機的資料', 'pill full')}<p class="sub" style="margin:6px 4px 14px">今天的雲端備份會被取代，前幾天的仍會保留。</p>${btn('close', '稍後再決定', 'txt full')}`),
  slist: () => box('手機上的每日副本', `<p class="sub" style="margin-bottom:8px">每天自動留一份，保留最近 7 天。刪除 App 後會一起消失。</p>${(ui.sheet.L || []).map(f => btn('sload:' + f.id, `<span class="g"><b>${when(f.at)}</b></span>${ic('next')}`, 'li')).join('') || '<p>還沒有副本，明天起會出現。</p>'}`),
  glist: () => box('選擇備份', `${(ui.sheet.L || []).map(f => btn('gload:' + f.id, `<span class="g"><b>${when(f.at)}</b>${f.size ? `<br><span class="sub">${Math.max(1, Math.round(f.size / 1024)).toLocaleString()} KB</span>` : ''}</span>${ic('next')}`, 'li')).join('') || '<p>雲端找不到備份。</p>'}<p class="sub" style="margin-top:14px">如果曾經在 Google 帳號移除這個 App，它可能看不到以前的備份。檔案仍在雲端硬碟時，可以先下載，再從設定的「匯入健身記錄數據」還原。</p>`),
  score: () => { const x = score(); return box('本週分數', `<p class="n big">${x.t} <span class="sub">/ 100</span></p><div class="li"><span class="g">達到每週目標<br><span class="sub">${x.v} / ${goalTxt(x.g)}</span></span><b class="n">${Math.round(60 * Math.min(1, x.v / x.g.n))} / 60</b></div><div class="li"><span class="g">練到的部位<br><span class="sub">${x.k} / 6 大部位</span></span><b class="n">${Math.round(40 * x.k / 6)} / 40</b></div><p class="sub" style="margin:12px 0">這是這個 App 自己訂的算法。</p>${btn('go:wkg', '修改每週目標', 'pill full')}`); },
  newex: () => { const f = ui.sheet; return box(f.id ? '編輯自定健身運動' : '新增自定健身運動', `<div class="ln"><label>名稱<input id="cn" data-f="n" maxlength="40" value="${esc(f.n)}"></label></div><div class="ln"><label>英文名稱（可不填）<input id="cen" data-f="en" maxlength="40" value="${esc(f.en)}"></label></div><div class="ln"><label>器材${sel('ceq', 'nx:eq', [...EQ().filter(x => x !== '有氧器材'), '自訂'].map(x => [x, x]), f.eq, '器材')}</label><label>記錄方式${sel('ctm', 'nx:tm', [['r', '次數'], ['d', '時間長度']], f.tm, '記錄方式')}</label></div><p class="lb" style="margin:12px 0 6px">主要部位</p><div class="wrap">${Object.entries(MUSCLES).map(([k, v]) => btn('nxm:p:' + k, v, `pill sm ${f.p.includes(k) ? 'w' : ''}`, `aria-pressed="${f.p.includes(k)}"`)).join('')}</div><p class="lb" style="margin:16px 0 6px">次要部位（可不選）</p><div class="wrap">${Object.entries(MUSCLES).filter(([k]) => !f.p.includes(k)).map(([k, v]) => btn('nxm:s:' + k, v, `pill sm ${f.s.includes(k) ? 'w' : ''}`, `aria-pressed="${f.s.includes(k)}"`)).join('')}</div>${btn('savex', f.id ? '儲存' : f.to ? '新增並選用' : '新增', 'pill w full', 'style="margin-top:18px"')}`); },
  imp: () => { const r = ui.imp || {}; if (r.json) return box('還原備份', `<p style="margin-bottom:16px">備份裡有 ${r.json.hist.length} 次訓練和 ${r.json.tpls.length} 份範本。目前的資料會被取代。</p>${btn('impok', '取代並還原', 'pill w full')}${btn('close', '取消', 'txt full')}`); if (r.bad) return box('讀不懂這個檔案', `<p>找不到日期或動作名稱欄位。</p><p class="sub" style="margin-top:8px">檔案裡的欄位：${esc(r.bad.slice(0, 20).join('、').slice(0, 300))}</p>`); const M = Object.values(r.made || {});
    return box('匯入健身記錄', r.L?.length ? `<p><b>${r.L.length} 次訓練</b>，${dayTxt(r.L[0].day)}（${r.L[0].day.slice(0, 4)}）到 ${dayTxt(r.L.at(-1).day)}（${r.L.at(-1).day.slice(0, 4)}）。</p>${r.dup ? `<p class="sub">略過 ${r.dup} 次已經有的訓練。</p>` : ''}${r.skip ? `<p class="sub">有 ${r.skip} 列缺少資料，會略過。</p>` : ''}${M.length ? `<p style="margin-top:12px"><b>會新增 ${M.length} 個自定動作</b></p><p class="sub">${M.slice(0, 12).map(m => `${esc(m[0])}（${MUSCLES[m[2][0]] || '部位未設定'}）`).join('、')}${M.length > 12 ? '…' : ''}。部位是依名稱猜的，可以再編輯。</p>` : ''}<p class="sub" style="margin:10px 0 16px">沒有用力程度的訓練會先記為 6。</p>${btn('impok', '匯入', 'pill w full')}` : '<p>沒有新的訓練可以匯入。</p>'); },
  about: () => box('圖資來源', '<p>人體圖：<a href="https://github.com/melihcolpan/MuscleMap">MuscleMap</a>，MIT 授權。</p><p>動作資料：<a href="https://github.com/yuhonas/free-exercise-db">free-exercise-db</a>，公有領域。</p>'),
  wmenu: () => box('訓練選項', `${wfields()}<p style="height:12px"></p>${btn('leave', '收起，繼續計時', 'pill full')}<p style="height:8px"></p>${btn('finish', '結束訓練', 'pill w full')}<p style="height:8px"></p>${btn('askdiscard', '捨棄這次訓練', 'txt full', 'style="color:var(--red)"')}`),
  hmenu: () => { const h = S.hist.find(x => x.id === ui.sheet.id), li = (a, i, t, x = '') => btn(a, `${ic(i)}<span class="g">${t}</span>`, 'li', x); return box(esc(h.name), `${li('wo:' + h.id, 'lift', '顯示健身記錄')}${li('woedit:' + h.id, 'pen', '編輯健身運動')}${li('wosets:' + h.id, 'clip', '編輯動作和組數')}${li('again:' + h.id, 'rep', '再做一次')}${li('astpl:' + h.id, 'save', '存成範本')}${li('share:' + h.id, 'share', '分享')}${li('delh:' + h.id, 'x', '刪除', 'style="color:var(--red)"')}`); },
  confirm: () => box(ui.sheet.t, `<p style="margin-bottom:16px">${ui.sheet.p}</p>${btn(ui.sheet.yes, ui.sheet.y, 'pill w full')}${btn('close', '取消', 'txt full', 'style="margin-top:6px"')}`),
  finish: () => {
    const W = S.W, f = ui.sheet, sets = doneSets(), min = finMin(), warm = sets.length - work1(sets).length, miss = W.blocks.reduce((a, b) => a + steps(b).filter(x => !x.done).length, 0), t = S.tpls.find(x => x.id === W.tpl);
    if (!sets.length) return box('結束訓練', `<p style="margin-bottom:16px">還沒有完成任何一組，不會留下紀錄。</p>${btn('discard', '結束，不記錄', 'pill w full')}`);
    const changed = !t || JSON.stringify(strip(t.blocks)) !== JSON.stringify(strip(W.blocks)), pr = [...new Set(sets.map(s => s.ex))].filter(e => lastSet(e) && Math.max(...sets.filter(s => s.ex === e).map(e1rm)) > bestE(e) + .01);
    return box('這次有多用力？', `<div class="rpe">${RPE.slice(1).map((_, i) => btn('rpe:' + (i + 1), i + 1, '', `aria-pressed="${f.rpe === i + 1}"`)).join('')}</div><p style="text-align:center" class="${f.rpe ? '' : 'sub'}">${f.rpe ? RPE[f.rpe] : '1 最輕鬆，10 完全力竭'}</p>
    <div class="tiles" style="margin:16px 0"><div><span>${ic('rep')}完成</span><b class="n">${sets.length - warm} 組</b></div><div><span>${ic('bolt')}時間</span><b class="n">${hm(min)}</b></div><div><span>${ic('kg')}總量 ${S.unit}</span><b class="n">${volTxt(vol({ sets }))}</b></div><div><span>${ic('fire')}估計大卡</span><b class="n">${f.rpe ? kcal(min, f.rpe, toKg(S.bw)) : '–'}</b></div></div>
    ${miss ? `<p class="sub" style="margin-bottom:12px">還有 ${miss} 組沒有勾選，不會記錄。${btn('close', '回去補勾', 'txt')}</p>` : ''}${f.idle ? `<p class="sub" style="margin-bottom:12px">最後一組在${when(f.at)}完成，時間先算到那時。</p>` : ''}<div class="ln"><label>時間長度（分鐘）<input id="fmin" data-c="fmin" inputmode="numeric" value="${min}"></label></div>${wfields()}<p style="height:14px"></p>
    ${pr.length ? `<div class="ban"><b>個人新紀錄</b><p>${pr.map(e => esc(exName(e))).join('、')}</p></div>` : ''}${changed ? `<p style="margin-bottom:8px"><b>${t ? `這次改過「${esc(t.name)}」` : '要存成範本嗎？'}</b></p>${seg('upd', t ? [['0', '只限這次'], ['1', '更新範本']] : [['0', '不用'], ['1', '存成範本']], f.upd ? '1' : '0')}<p style="height:14px"></p>` : ''}
    ${btn('saveh', f.rpe ? '儲存訓練' : '先選用力程度', 'pill w full', f.rpe ? '' : 'disabled')}${btn('askdiscard', '捨棄這次訓練', 'txt full', 'style="margin-top:6px"')}`);
  }
};

/* ---------- render ---------- */
const VIEWS = { gym, home, trend, me, work, edit, tpls, cal, wo, woedit, wosets, ex, st, ...P }, TABS = ['gym', 'home', 'trend', 'me'], FULL = ['work', 'edit', 'woedit', 'wosets', 'ex', 'st'];
let lastView = '', lock = null, full = false;
async function awake() { const on = !!S.W && S.set.awake; try { if (on && !lock && document.visibilityState === 'visible') { lock = navigator.wakeLock?.request('screen'); const l = await lock; l?.addEventListener('release', () => { lock = null; }); } else if (!on && lock) { const l = await lock; lock = null; l?.release(); } } catch { lock = null; } }
function dock(view) {
  if (FULL.includes(view) || ui.nav.some(n => n.k === 'set')) return '';
  const A = active(), W = S.W, ex = A?.c.it.ex, left = W?.rest ? Math.ceil((W.rest.end - Date.now()) / 1000) : 0;
  return `<div class="dock">${W ? btn('resume', `${ex ? thumb(ex, 's') : ''}<div><b>${ex ? esc(exName(ex)) : esc(W.name)}</b><small>${A ? `下一組：${setTxt(A.c)}` : '繼續訓練'}</small></div><span class="n" id="mt" style="${left > 0 ? '' : 'color:#fff'}">${left > 0 ? mmss(Math.max(0, W.rest.total - left)) : clock((Date.now() - W.start) / 1000)}</span>`, 'mini glass', 'aria-label="回到訓練"') : ''}
  <nav class="tabs glass" aria-label="分頁">${[['gym', '健身運動'], ['home', '主頁'], ['trend', '趨勢'], ['me', '你']].map(([k, n]) => btn('tab:' + k, ic(k) + n, '', `aria-label="${n}" ${k === ui.tab ? 'aria-current="page"' : ''}`)).join('')}${btn('sheet:coach', ic('star') + '教練', 'orb', 'aria-label="教練"')}</nav></div>`;
}
function onScroll(el) { const y = el.scrollTop; app.classList.toggle('down', y > 40); if (Math.abs(y - (el.py || 0)) > 6 || y < 60) { FX.fold(() => app.classList.toggle('small', y > 60 && y > (el.py || 0))); el.py = y; } }
// Which way a page should move: compare how deep we were with how deep we are.
const where = () => ({ o: ui.over.length, l: S.edit ? 1 : S.rec ? (S.rec.v === 'sets' && !S.rec.direct ? 2 : 1) : 0, w: ui.tab === 'work', n: ui.nav.length, s: ui.nav.some(x => x.k === 'set'), t: TABS.indexOf(ui.tab), r: ui.over.at(-1)?.r });
let was = null;
function moveKind(a, b) {
  if (!a) return null; if (a.o !== b.o) return b.o > a.o ? b.r ? 'grow' : 'up' : a.r ? 'shrink' : 'down'; if (a.l !== b.l) return b.l > a.l ? a.l ? 'push' : 'up' : b.l ? 'pop' : 'down'; if (a.w !== b.w) return b.w ? 'up' : 'down';
  if (a.t !== b.t) return b.t > a.t ? 'right' : 'left'; if (a.s !== b.s) return b.s ? 'up' : 'down'; if (a.n !== b.n) return b.n > a.n ? 'push' : 'pop'; return 'fade';
}
function render() {
  clearTimeout(pend); if (ui.tab === 'work' && !S.W || ui.tab !== 'work' && !TABS.includes(ui.tab)) ui.tab = 'gym';
  const top = ui.over.at(-1) || ui.nav.at(-1), view = ui.over.length ? top.k : S.edit ? 'edit' : S.rec ? (S.rec.v === 'sets' ? 'wosets' : 'woedit') : ui.tab === 'work' ? 'work' : top ? top.k : ui.tab, vk = view + (top?.id || '');
  const same = vk === lastView, old = app.querySelector('.scr'); if (!same && old) ui.pos[lastView] = old.scrollTop;
  const y = same && old ? old.scrollTop : ui.back ? ui.pos[vk] || 0 : 0, os = sheetEl.querySelector('.sh'), keep = os && sheetEl.dataset.t === ui.sheet?.t0, sy = keep ? os.scrollTop : 0, cx = keep ? sheetEl.querySelector('.chips')?.scrollLeft : 0;
  const ae = document.activeElement, fid = ae?.id, fa = ae?.dataset?.a;
  FX.off = S.set.calm; const pl = where(), kind = same || !old ? null : moveKind(was, pl), hs = same ? [...app.querySelectorAll('.hs')].map(e => e.scrollLeft) : [], fx = FX.before(kind);
  memos = new Map(); let html; try { html = VIEWS[view]() + dock(view); } finally { memos = null; } app.innerHTML = html; ui.say = false; app.querySelectorAll('.hs').forEach((e, i) => { if (hs[i]) e.scrollLeft = hs[i]; });
  const now = app.querySelector('.scr'); now.scrollTop = y; now.py = y; if (!same) app.classList.remove('small', 'down'); else app.classList.toggle('down', y > 40);
  now.addEventListener('scroll', () => onScroll(now), { passive: true });
  const car = document.getElementById('car'); if (car) { car.scrollLeft = ui.g * car.clientWidth; car.addEventListener('scroll', () => { const n = Math.round(car.scrollLeft / car.clientWidth); if (n === ui.g) return; ui.g = n; [...document.getElementById('dots').children].forEach((d, i) => d.classList.toggle('on', i === n)); now.style.setProperty('--glow', recovered(gauges()[n][1])[2]); }, { passive: true }); }
  FX.sheet0(sheetEl.dataset.t || '', ui.sheet?.t0 || ''); sheetEl.innerHTML = ui.sheet ? SHEETS[ui.sheet.k]() : ''; sheetEl.dataset.t = ui.sheet?.t0 || ''; app.inert = !!ui.sheet;
  const ns = sheetEl.querySelector('.sh'); if (ns) { ns.scrollTop = sy; const ch = ns.querySelector('.chips'); if (ch) ch.scrollLeft = cx || 0; }
  const back = fid ? document.getElementById(fid) : fa ? [...document.querySelectorAll('#phone [data-a]')].find(e => e.dataset.a === fa) : null;
  if (back) back.focus({ preventScroll: true }); else if (ns && !os) ns.querySelector('button').focus({ preventScroll: true });
  if (view === 'cal' && !same && !ui.back) { const m = document.getElementById('mnow'); if (m) now.scrollTop = now.py = m.offsetTop - app.querySelector('.hd').offsetHeight - 8; }
  ui.back = false; lastView = vk; awake(); drawRests(); drawHr(); drawBars(); drawRadar(); drawLine(); FX.after(fx, { r: pl.r || was?.r }); FX.sheet1(); was = pl; saveSoon(); cloudSoon();
}
// A typed field re-renders after the tap that closed it, so that tap is not lost.
let pend, down = false; const later = () => { clearTimeout(pend); pend = setTimeout(() => down ? later() : render(), 40); };
let tt; const toast = m => { toastEl.classList.remove('act'); toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(hush, 2400); };
const hush = () => { toastEl.classList.remove('on', 'act'); tt = setTimeout(() => { toastEl.textContent = ''; }, 500); };
// A delete happens at once and can be taken back while the ring runs down.
let un = null;
function undo(m, back) { un = back; toastEl.innerHTML = `<svg class="ring" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" pathLength="100"/></svg><span>${esc(m)}</span>${btn('undo', ic('undo') + '復原')}`; toastEl.classList.add('on', 'act'); clearTimeout(tt); tt = setTimeout(() => { un = null; hush(); }, 6500); }
// Takes back a change to the exercise list, unless the list changed again since.
const undoList = (m, c, prev, fx) => { const L = blkList(c), now = JSON.stringify(L); undo(m, () => { const l = c === 'w' ? S.W?.blocks : c === 'h' ? S.rec?.blocks : S.edit?.blocks; if (!l || JSON.stringify(l) !== now) { toast('之後又改過，無法復原'); return; } l.splice(0, l.length, ...prev); if (fx) FX.del = fx; toast('已復原'); }); };
const open = (k, o = {}) => { ui.sheet = { k, t0: uid(), ...o }; };

/* ---------- actions ---------- */
const hasDone = (b, it) => Object.keys(b.done || {}).some(k => k.split('|')[1] === it.id);
// Editing one set also changes the later open sets that had the same value.
function setVal(c, k, key, f, v) {
  const b = blkList(c)[k], L = steps(b), at = L.findIndex(x => x.key === key), x = L[at]; if (!x) return;
  if (x.done) { x.done[f] = v; return; }
  if (c === 'h') { b.ov[key] = { ...b.ov[key], [f]: v }; return; }
  const was = JSON.stringify(x[f]); b.ov ||= {};
  for (const y of L.slice(at)) if (y.key === key || S.set.auto && !y.done && y.it === x.it && y.st === x.st && y.wu === x.wu && JSON.stringify(y[f]) === was) b.ov[y.key] = { ...b.ov[y.key], [f]: v };
}
function begin(name, tpl, blocks) { ui.nav = []; ui.over = []; S.W = { name, tpl, start: Date.now(), b: 0, rest: null, blocks: clone(blocks).map(b => ({ ...b, done: {}, ov: b.ov || {} })) }; ui.tab = 'work'; ui.open = {}; ui.sheet = null; S.edit = null; }
const guard = (yes, go) => S.W ? open('confirm', { t: '已有訓練進行中', p: '開始新的訓練，會捨棄目前的進度。', yes, y: '捨棄並開始' }) : go();
function place(ex) {
  const p = ui.sheet.to; if (!p) { ui.sheet = null; over('ex', ex); return; }
  if (p[0] === 'swap') { open('why', { to: ex, k0: p[1], i: p[2] }); return; }
  const L = blkList(p[0]), it = itemFor(ex);
  if (p[1] === 'new') { L.push({ ...newBlock([it], S.set.sets, S.set.rest), done: {}, ov: {} }); ui.open[L.at(-1).id] = true; goTo(L.at(-1).id); }
  else if (p[2] === 'add') { L[p[1]].items.push(it); L[p[1]].drop = null; }
  else change(L[p[1]], p[2], ex);
  ui.sheet = null;
}
function change(b, i, ex) { const it = b.items[i], n = itemFor(ex); it.ex = ex; it.w = n.w; it.d = n.d; it.km = n.km; if (!it.r) it.r = n.r || 10; for (const k of Object.keys(b.ov || {})) if (k.split('|')[1] === it.id) delete b.ov[k]; }
const goTo = id => setTimeout(() => document.getElementById('b-' + id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80);
let movedAt = 0;
const showCur = () => { const a = active(); if (a?.k) goTo(a.b.id); };
const over = (k, id) => { const r = k === 'ex' && !ui.sheet ? ui.src : null; ui.sheet = null; if (k === 'ex') ui.et = 'about'; else ui.stt = 'data'; ui.over.push({ k, id, r }); };
const go = (k, id) => { ui.sheet = null; ui.over = []; ui.nav.push({ k, id }); };
const recKey = () => { const { name, desc, note, pic, rpe, at, min } = S.rec; return JSON.stringify([name, desc, note, pic, rpe, at, min, recSets()]); };
function edit0(id, v) { const h = id ? S.hist.find(x => x.id === id) : recOf(); S.rec = { id: h.id, at: h.at, min: h.min, name: h.name, desc: h.desc || '', note: h.note || '', pic: h.pic || null, rpe: h.rpe, blocks: recBlocks(h), v, direct: v === 'sets' }; S.rec.was = recKey(); S.rec.sets0 = JSON.stringify(recSets()); ui.sheet = null; ui.open = {}; }
const fromHist = h => recBlocks(h).map(b => { for (const v of Object.values(b.ov)) delete v.rest; return b; });
function copy(t, ok) { const old = () => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let y = false; try { y = document.execCommand('copy'); } catch { } a.remove(); toast(y ? ok : '這裡不允許複製'); }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast(ok), old); else old(); }
const send = (t, ok) => { if (navigator.share) navigator.share({ text: t }).catch(e => { if (e.name !== 'AbortError') copy(t, ok); }); else copy(t, ok); };
function saveFile(name, text, type) {
  const f = new File([text], name, { type }), link = () => { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); toast('已送出檔案。沒有看到檔案時，請用「複製內容」'); };
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') link(); }); else link();
}
const setGoal = (n, by) => { const w = weekStart(Date.now()), L = S.set.goals = S.set.goals.filter(g => g.from < w); L.push({ from: w, n, by }); };
const A = {
  gin() { cloudDo('in', async () => {
    const r = await cloudAsk('signIn'); cloud = { email: r.email || 'Google 帳號', rev: '', at: 0, sum: '', n: 0, state: 'in' }; keepCloud(); const i = await cloudAsk('info');
    if (!i.rev) { if (untouched()) toast('已登入，雲端還沒有備份'); else await cloudSave(false); return; }
    if (!untouched()) { cloud.found = i.at || 1; open('cloud'); return; }
    cloud.found = i.at || 1; const b = await cloudAsk('load'), o = readBackup(b.text); takeBackup(o, b); toast(`已還原 ${o.hist.length} 次訓練`);
  }); return false; },
  gmerge() { ui.sheet = null; cloudDo('load', async () => { const b = await cloudAsk('load'), o = readBackup(b.text); merge(o); seen(b, o.hist.length); await cloudSave(false, true); toast(`已合併，共 ${S.hist.length} 次訓練`); }); return false; },
  glist() { cloudDo('load', async () => { const r = await cloudAsk('list'); open('glist', { L: r.files || [] }); }); return false; },
  gsave() { cloudDo('save', () => cloudSave(false)); return false; }, gforce() { ui.sheet = null; cloudDo('save', () => cloudSave(true)); return false; },
  gload(id) { ui.sheet = null; cloudDo('load', async () => { const r = await cloudAsk('load', id ? { id } : {}); if (!r.text) return toast('雲端還沒有備份'); ui.imp = { json: readBackup(r.text), rev: r.rev, at: r.at, old: !!id }; open('imp'); }); return false; },
  gout() { if (dirty()) { open('confirm', { t: '還有變更沒備份', p: '現在登出，這些變更只會留在這支手機。', yes: 'gout2', y: '仍要登出' }); return; } return A.gout2(); },
  gout2() { ui.sheet = null; cloudDo('out', async () => { await cloudAsk('signOut'); cloud = { email: '', rev: '', at: 0, sum: '', n: 0, state: '' }; toast('已登出，資料仍在這支手機'); }); return false; },
  undo() { const f = un; un = null; clearTimeout(tt); if (f) f(); },
  noop() { }, tab(t) { ui.tab = t; ui.nav = []; ui.over = []; ui.muscle = null; }, back() { (ui.over.length ? ui.over : ui.nav).pop(); ui.back = true; }, hint() { S.hint = 1; }, close() { ui.sheet = null; }, sheet(k) { open(k); }, more() { ui.feed += 10; },
  muscle(m) { ui.muscle = ui.muscle === m ? null : m; }, cal() { go('cal'); }, tpls() { go('tpls'); }, tpl(id) { open('tpl', { id }); }, tt(i) { ui.tt = i === '' ? '' : [...new Set(S.tpls.flatMap(t => t.tags || []))][i]; ui.sheet = null; }, tm(m) { ui.tm = m; ui.sheet = null; }, ts(k) { ui.ts = k; ui.sheet = null; },
  dayw(d) { const L = S.hist.filter(h => h.day === d); if (L.length === 1) go('wo', L[0].id); else open('dayw', { d }); }, wo(id) { go('wo', id); },
  ex(id) { if (id !== ui.over.at(-1)?.id || ui.over.at(-1).k !== 'ex') over('ex', id); }, st(id) { over('st', id); }, stpr(id) { ui.stt = 'pr'; over('st', id); }, et(k) { ui.et = k; }, stt(k) { ui.stt = k; }, fold1(k) { ui.open[k] = !ui.open[k]; }, go(k) { go(k); }, sheet1(k, id) { open(k, { id }); },
  col(ex) { open('col', { ex }); }, col2(v) { S.set.col[ui.sheet.ex] = v; ui.sheet = null; },
  fav(e) { const L = S.set.fav, i = L.indexOf(e); i < 0 ? L.push(e) : L.splice(i, 1); ui.say = i < 0; }, noex(e) { const L = S.set.no, i = L.indexOf(e); i < 0 ? L.push(e) : L.splice(i, 1); ui.sheet = null; toast(i < 0 ? '之後不會推薦這個動作' : '已恢復推薦'); },
  addnow(e) { ui.over = []; ui.tab = 'work'; A.addex(e); toast('已加入訓練'); }, startex(e) { guard('startex2:' + e, () => begin(exName(e), null, [newBlock([itemFor(e)], S.set.sets, S.set.rest)])); }, startex2(e) { S.W = null; A.startex(e); },
  newex(id) { const c = id && S.custom[id], to = ui.sheet?.to, q = document.getElementById('q')?.value.trim() || ''; open('newex', { id, to, n: c ? c[0] : q, en: c?.[5] || '', eq: c?.[1] || '啞鈴', tm: id && timed(id) ? 'd' : 'r', p: c ? [...c[2]] : [], s: c ? [...c[3]] : [] }); },
  nxm(w, m) { const L = ui.sheet[w], i = L.indexOf(m); i < 0 ? L.push(m) : L.splice(i, 1); if (w === 'p') ui.sheet.s = ui.sheet.s.filter(x => !ui.sheet.p.includes(x)); },
  savex() { const f = ui.sheet, n = f.n.trim(); if (!n) { toast('先輸入動作名稱'); return false; } if (!f.p.length) { toast('至少選一個主要部位'); return false; } const id = f.id || 'c' + uid(); S.custom[id] = [n, f.eq, f.p, f.s, S.custom[id]?.[4] ?? (f.eq === '自重' ? 0 : 20), f.en.trim()]; S.set.col[id] = f.tm; if (f.to) place(id); else { ui.sheet = null; if (!f.id) over('ex', id); toast(f.id ? '已儲存' : '已新增'); } },
  delex(e) { open('confirm', { t: '刪除這個動作？', p: '不會再出現在動作清單。用過它的紀錄會保留。', yes: 'delex2:' + e, y: '刪除' }); }, delex2(e) { S.set.hide.push(e); S.set.fav = S.set.fav.filter(x => x !== e); ui.sheet = null; ui.over = ui.over.filter(o => o.id !== e); },
  past() { S.rec = { id: uid(), fresh: true, at: +daysAgo(1), min: 60, name: '健身運動', desc: '', note: '', pic: null, rpe: 6, blocks: [], v: 'info' }; S.rec.was = recKey(); S.rec.sets0 = ''; ui.sheet = null; ui.open = {}; },
  sharetrend() { const R = inDays(ui.drange), s = R.flatMap(h => h.sets); send(`過往 ${ui.drange} 天\n${R.length} 次訓練，${hm(R.reduce((a, h) => a + h.min, 0))}\n${s.length} 組，總量 ${volTxt(vol({ sets: s }))} ${S.unit}\n約 ${R.reduce((a, h) => a + h.kcal, 0).toLocaleString()} 大卡`, '已複製趨勢摘要'); },
  shareme() { send(`${S.name || '我'}的健身紀錄\n${S.hist.length} 次訓練，連續 ${streak()} 星期\n總量 ${volTxt(S.hist.reduce((a, h) => a + vol(h), 0))} ${S.unit}`, '已複製個人檔案摘要'); },
  flag(k) { S.set[k] = !S.set[k]; }, dist(u) { S.set.dist = u; }, expr(k) { S.set.exp = k; }, aim(k) { const L = S.set.aim, i = L.indexOf(k); i < 0 ? L.push(k) : L.splice(i, 1); }, avoid(m) { const L = S.set.avoid, i = L.indexOf(m); i < 0 ? L.push(m) : L.splice(i, 1); },
  zone(i, d) { const Z = S.set.zones, B = [50, ...Z, 100]; Z[i] = clamp(Z[i] + +d, B[+i] + 1, B[+i + 2] - 1); }, zreset() { S.set.zones = [59, 69, 79, 89]; S.set.hr = null; toast('已還原'); },
  gn(d) { const g = goalFor(weekStart(Date.now())); setGoal(g.by === 'min' ? clamp(g.n + d * 30, 30, 900) : clamp(g.n + +d, 1, 7), g.by); }, num1(k, d) { const s = S.set; if (k === 'sets') s.sets = clamp(s.sets + +d, 1, 10); else s.rest = clamp(s.rest + d * 15, 0, 600); },
  usegym(id) { S.set.gym = id; }, gyme(id) { go('gyme', id); }, newgym() { const id = uid(); S.set.gyms.push({ id, name: '新的健身房', off: [] }); go('gyme', id); }, eq(id, q) { const L = S.set.gyms.find(g => g.id === id).off, i = L.indexOf(q); i < 0 ? L.push(q) : L.splice(i, 1); },
  delgym(id) { S.set.gyms = S.set.gyms.filter(g => g.id !== id); if (S.set.gym === id) S.set.gym = S.set.gyms[0].id; A.back(); },
  slist() { sAsk('list').then(r => { open('slist', { L: r.files || [] }); render(); }).catch(() => { toast('讀不到副本'); }); return false; }, sload(id) { sAsk('load', { id }).then(r => { ui.imp = { json: readBackup(r.text) }; open('imp'); render(); }).catch(() => { toast('這份副本讀不出來'); }); return false; },
  fps() {
    ui.fps = { run: true }; setTimeout(() => { const T = []; let l = 0; const f = t => { if (l) T.push(t - l); l = t; if (T.reduce((a, x) => a + x, 0) < 2500) requestAnimationFrame(f); else { const m = [...T].sort((a, x) => a - x)[T.length >> 1]; ui.fps = { hz: Math.round(1000 / m), max: Math.round(Math.max(...T)), drop: T.reduce((a, x) => a + Math.max(0, Math.round(x / m) - 1), 0) }; render(); } }; requestAnimationFrame(f); }, 500);
  }, pasteok() { const t = document.getElementById('pst').value.trim(); if (!t) { toast('先貼上內容'); return false; } importText(t); return false; }, outjson() { ui.outF = 'json'; go('out'); }, outfile() { saveFile(...outData()); return false; }, outcopy() { copy(outData()[1], '已複製，可以貼到備忘錄保存'); return false; },
  impok() { const r = ui.imp; ui.imp = null; ui.sheet = null; if (r.json) { if (r.rev) { const c = cloud.rev; takeBackup(r.json, r); if (r.old) { cloud.rev = c || r.rev; cloud.sum = ''; } keepCloud(); } else { const rv = S.rv; S = r.json; S.rv = rv; S.W ||= null; S.edit = S.rec = null; fix(); } ui = { ...UI0, open: {}, nav: [], pos: {}, over: [] }; toast('已還原備份'); return; } Object.assign(S.custom, r.made); S.hist = [...S.hist, ...r.L].sort((a, b) => a.at - b.at); toast(save() ? `已匯入 ${r.L.length} 次訓練` : '儲存空間不足，重新開啟後可能會消失'); },
  woedit(id) { edit0(id, 'info'); }, wosets(id) { edit0(id, 'sets'); }, recsets() { S.rec.b0 = clone(S.rec.blocks); S.rec.v = 'sets'; ui.open = {}; }, nopic() { S.rec.pic = null; }, recrpe(n) { S.rec.rpe = +n; },
  recx() { if (S.rec.was === recKey()) { A.recx2(); return; } open('confirm', { t: '放棄修改？', p: '這次的修改不會儲存。', yes: 'recx2', y: '放棄修改' }); }, recx2() { S.rec = null; ui.sheet = null; ui.back = true; },
  recok() { const e = S.rec, sets = recSets(); if (e.at + e.min * 6e4 > Date.now() + 6e4 && (e.fresh || JSON.stringify([e.at, e.min]) !== JSON.stringify((h => [h?.at, h?.min])(S.hist.find(x => x.id === e.id))))) return toast('結束時間不能在未來，請改開始時間或時間長度'); let h = S.hist.find(x => x.id === e.id); if (!sets.length) return toast(e.fresh ? '先加入做過的運動' : '至少要留一個動作'); const add = !h && e.fresh; if (add) { h = { id: e.id, tpl: null }; S.hist.push(h); go('wo', h.id); } if (h) { Object.assign(h, { at: e.at, day: ymd(new Date(e.at)), min: e.min, name: e.name.trim() || '未命名', desc: (e.desc || '').trim(), note: (e.note || '').trim(), pic: e.pic || null, rpe: e.rpe, kcal: kcal(e.min, e.rpe, toKg(S.bw)) }); if (e.sets0 !== JSON.stringify(sets)) h.sets = sets; if (add || h.hk || hk.q['w:' + h.id]) hWo(h); S.hist.sort((a, b) => a.at - b.at); } S.rec = null; ui.back = true; toast('已儲存'); },
  setsx() { if (S.rec.direct) { A.recx(); return; } S.rec.blocks = S.rec.b0; S.rec.v = 'info'; }, setsok() { if (S.rec.direct) { A.recok(); return; } S.rec.v = 'info'; },
  again(id) { guard('again2:' + id, () => { const h = S.hist.find(x => x.id === id); begin(h.name, null, fromHist(h)); }); }, again2(id) { S.W = null; A.again(id); }, astpl(id) { const h = S.hist.find(x => x.id === id); S.tpls.push({ id: uid(), name: h.name, blocks: fromHist(h) }); ui.sheet = null; toast('已存成範本'); },
  share(id) { const h = id ? S.hist.find(x => x.id === id) : recOf(), t = `${h.name}（${dayTxt(h.day)}）\n${hm(h.min)}，${volTxt(vol(h))} ${S.unit}，約 ${h.kcal} 大卡\n` + groups(h).flatMap(g => g.ex.map(([e, L]) => `${exName(e)}：${L.map(s => setTxt(s)).join('、')}`)).join('\n'); ui.sheet = null; send(t, '已複製訓練內容'); },
  sore(m, v) { S.asked[m] = ymd(new Date()); S.fac[m] = clamp((S.fac[m] || 1) * [.92, 1, 1.1][v], .5, 2); toast(v === '1' ? '收到，恢復速度維持不變' : `已調整${MUSCLES[m]}的恢復速度`); },
  start(id) { const t = S.tpls.find(t => t.id === id); if (!t.blocks.length) return toast('這份範本還沒有動作'); guard('restart:' + id, () => begin(t.name, id, t.blocks)); }, restart(id) { S.W = null; A.start(id); },
  blank() { guard('reblank', () => begin('空白訓練', null, [])); }, reblank() { S.W = null; A.blank(); }, auto() { guard('reauto', () => begin('自動安排', null, autoBlocks())); }, reauto() { S.W = null; A.auto(); },
  resume() { ui.tab = 'work'; showCur(); }, leave() { ui.tab = 'gym'; ui.sheet = null; },
  newtpl() { S.edit = { id: uid(), name: '新範本', blocks: [] }; ui.sheet = null; }, edit(id) { S.edit = clone(S.tpls.find(t => t.id === id)); ui.sheet = null; }, canceledit() { S.edit = null; },
  saveedit() { const e = S.edit; if (!e.blocks.length) return toast('先加入一個動作'); e.name = e.name.trim() || '未命名'; e.blocks = cleanBlocks(e.blocks); const i = S.tpls.findIndex(t => t.id === e.id); i < 0 ? S.tpls.push(e) : S.tpls[i] = e; S.edit = null; toast('範本已儲存'); },
  dup(id) { const t = clone(S.tpls.find(x => x.id === id)); t.id = uid(); t.name += ' 副本'; S.tpls.push(t); toast('已複製'); },
  deltpl() { const i = S.tpls.findIndex(t => t.id === S.edit.id), t = S.tpls[i]; S.tpls.splice(i, 1); S.edit = null; ui.sheet = null; ui.back = true; undo(`已刪除範本「${t.name}」`, () => { S.tpls.splice(i, 0, t); toast('已復原'); }); },
  fold(c, k) { const b = blkList(c)[k]; ui.open[b.id] = !(ui.open[b.id] ?? (c === 'h' ? k === '0' : !blockDone(b))); }, tune(c, k) { open('tune', { c, k0: +k }); }, lib() { open('pick'); },
  mv(c, k, d) { const L = blkList(c), j = +k + +d; if (!L[j]) return;[L[k], L[j]] = [L[j], L[k]]; ui.sheet = null; },
  rm(c, k, i) { const L = blkList(c), b = L[k]; if (hasDone(b, b.items[i])) return toast('已有完成的組，先取消勾選才能移除'); const prev = clone(L), nm = exName(b.items[i].ex); b.items.splice(i, 1); if (!b.items.length) { L.splice(k, 1); if (c === 'w') S.W.b = clamp(S.W.b, 0, Math.max(0, L.length - 1)); ui.sheet = null; } undoList(`已移除${nm}`, c, prev); },
  rmset(c, k, s) { const b = blkList(c)[k]; s = +s; if (b.sets === 1) return toast('至少要有一組'); const at = x => +x.split('|')[0]; if (Object.keys(b.done || {}).some(x => at(x) === s)) return toast('這組已完成，先取消勾選才能刪除'); const prev = clone(blkList(c)), id = 'b-' + b.id; FX.del = { id, s }; for (const f of ['done', 'ov']) b[f] = Object.fromEntries(Object.entries(b[f] || {}).filter(([x]) => at(x) !== s).map(([x, v]) => [at(x) > s ? `${at(x) - 1}|${x.split('|').slice(1).join('|')}` : x, v])); b.sets--; undoList('已刪除一組', c, prev, { id, s, back: true }); },
  wu(c, k, ...x) { const b = blkList(c)[k], key = x.join(':'), t = steps(b).find(y => y.key === key); if (!t) return; const on = !(t.done || t).wu; b.ov ||= {}; b.ov[key] = { ...b.ov[key], wu: on ? 1 : 0 }; if (t.done) { if (on) t.done.wu = 1; else delete t.done.wu; } toast(on ? '熱身組，不計入訓練量和個人紀錄' : '改回正式組'); },
  hon() { if (hk.busy) return; hk.busy = true; hk.bad = ''; hAsk('request').then(r => { hk.w = r.write || null; hk.on = true; hk.at = 0; hk.busy = false; return hSync(); }).catch(e => { hk.busy = false; hk.bad = HERR[e.message] || HERR.failed; keepHk(); later(); }); },
  hsync() { clearTimeout(hT); hSync(); }, hflag(k) { hk[k] = !hk[k]; const p = { wo: 'w:', wt: 'b:' }[k]; if (p && !hk[k]) for (const q of Object.keys(hk.q)) if (q.startsWith(p) && hk.q[q] === 'save') delete hk.q[q]; keepHk(); }, hoff() { clearTimeout(hT); hk = { ...HK0(), no: hk.no }; keepHk(); toast('已停止連接，Apple 健康裡的資料仍保留'); },
  exn(e) { open('exn', { e, n: S.exn[e] || '' }); }, exnok() { const f = ui.sheet, n = f.n.trim(); if (n) S.exn[f.e] = n.slice(0, 200); else delete S.exn[f.e]; ui.sheet = null; toast(n ? '已儲存備註' : '已清除備註'); },
  plate(c, k) { const b = blkList(c)[k], L = steps(b), x = L.find(y => !y.done && !y.wu) || L.at(-1); open('plate', { v: disp((x.done || x).w) }); }, plv(d) { ui.sheet.v = Math.max(0, Math.round((ui.sheet.v + +d) * 100) / 100); },
  delbw(day) { const i = S.bwl.findIndex(x => x.day === day), x = S.bwl[i]; if (!x) return; S.bwl.splice(i, 1); const q = hk.q['b:' + day]; if (x.hk) hk.no.push(day); else hWt(day, true); keepHk(); undo('已刪除體重紀錄', () => { hk.no = hk.no.filter(d => d !== day); if (q) hk.q['b:' + day] = q; else delete hk.q['b:' + day]; keepHk(); if (!S.bwl.some(y => y.day === day)) S.bwl.push(x); S.bwl.sort((a, b) => a.at - b.at); if (S.bwl.at(-1) === x) S.bw = { v: x.v, u: x.u }; toast('已復原'); }); if (S.bwl.length) { const l = S.bwl.at(-1); S.bw = { v: l.v, u: l.u }; } },
  addset(c, k) { const b = blkList(c)[k], L = steps(b), s = b.sets; b.ov ||= {}; for (const x of L.filter(x => x.s === s - 1 && !x.st)) b.ov[skey(s, x.it, 0)] = { w: { ...(x.done?.w || x.w) }, r: x.done?.r || x.r, ...more2({ ...(x.done || x), wu: 0 }) }; if (b.drop && !b.drop.all) for (const x of L.filter(x => x.st)) if (x.done) return toast('遞減已完成，先取消勾選才能加組'); b.sets++; },
  join(c, k) { const L = blkList(c), a = L[k], b = L[+k + 1]; if ([a, b].some(x => Object.keys(x.done || {}).some(y => !y.endsWith('|0')))) return toast('遞減已完成，先取消勾選才能合併'); a.items.push(...b.items); a.sets = Math.max(a.sets, b.sets); a.drop = null; a.done = { ...a.done, ...b.done }; a.ov = { ...a.ov, ...b.ov }; L.splice(+k + 1, 1); if (c === 'w' && S.W.b > k) S.W.b--; toast('已合併，動作之間不休息'); },
  split(c, k) { const L = blkList(c), b = L[k], own = (o, it) => Object.fromEntries(Object.entries(o || {}).filter(([x]) => x.split('|')[1] === it.id)); const parts = b.items.map((it, i) => ({ ...clone(b), id: i ? uid() : b.id, items: [it], done: own(b.done, it), ov: own(b.ov, it) })); L.splice(k, 1, ...parts); if (c === 'w' && S.W.b > k) S.W.b += parts.length - 1; ui.sheet = null; },
  drop(c, k, v) { const b = blkList(c)[k]; if (Object.keys(b.done || {}).some(x => !x.endsWith('|0'))) return toast('遞減已完成，先取消勾選才能更改'); b.drop = v === '1' ? b.drop || { n: 2, pct: 20, all: false } : null; },
  addto(c, k) { const b = blkList(c)[k]; if (Object.keys(b.done || {}).some(x => !x.endsWith('|0'))) return toast('遞減已完成，先取消勾選才能更改'); open('pick', { to: [c, +k, 'add'] }); },
  pick(c, k, i) { open('pick', { to: c === 'swap' ? ['swap', ui.sheet.k0, ui.sheet.i] : [c, k === 'new' ? k : +k, i != null ? +i : null] }); }, pm(m) { ui.sheet.m = m; ui.sheet.q = document.getElementById('q').value; }, choose(e) { place(e); },
  swap(k, i) { open('swap', { k0: +k, i: +i }); }, why(e) { open('why', { to: e, k0: ui.sheet.k0, i: ui.sheet.i }); },
  swapto(k, i, e, how) { const b = S.W.blocks[k], it = b.items[i], L = (S.learn[it.ex] ||= {}); ui.sheet = null; if (it.ex === e) return; L[e] ||= {}; L[e][how] = (L[e][how] || 0) + 1; change(b, i, e); toast(how === 'wrong' ? '已修正，下次會優先列出' : '已更換，記住這個習慣了'); },
  addex(e) { S.W.blocks.push({ ...newBlock([itemFor(e)], S.set.sets, S.set.rest), done: {}, ov: {} }); goTo(S.W.blocks.at(-1).id); ui.sheet = null; }, heavier() { const A0 = active(); if (A0) setVal('w', A0.k, A0.c.key, 'w', stepW(A0.c.w, 1)); ui.sheet = null; toast('已加重'); },
  tick(k, ...rest) {
    if (Date.now() - movedAt < 700) return false;   // a double tap must not reach the next exercise while the page scrolls
    const W = S.W, b = W.blocks[k], key = rest.join(':'), L = steps(b), at = L.findIndex(x => x.key === key), x = L[at]; b.done ||= {};
    if (x.done) { delete b.done[key]; if (W.last === key) { W.rest = null; W.last = null; } return; }
    const now = Date.now();
    b.done[key] = { ex: x.it.ex, w: { ...x.w }, r: timed(x.it.ex) ? 0 : x.r, ...(timed(x.it.ex) ? { d: x.d ?? 30 } : {}), ...(isCardio(x.it.ex) ? { km: x.km || 0 } : {}), ...(x.wu ? { wu: 1 } : {}), ...(W.restAt && !x.i && !x.st ? { rest: Math.min(3599, Math.round((now - W.restAt) / 1000)) } : {}) }; W.b = +k; W.last = key; W.tickAt = now; tone(0); W.restAt = null; W.rest = null;
    const n = L[at + 1]; if (n && n.s === x.s && !n.done) { toast(b.items.length > 1 ? `不休息，直接做 ${letters(n.i)}：${exName(n.it.ex)}` : `不休息，降到 ${wTxt(n.w)}`); return; }
    if (W.blocks.every(blockDone)) { toast('全部完成，按右上角旗子結束'); return; }
    if (blockDone(b)) { delete ui.open[b.id]; const a = active(); if (a) { W.b = a.k; movedAt = Date.now(); goTo(a.b.id); } }
    W.restAt = now; const nb = active()?.b || b; if (nb.rest) W.rest = { end: now + nb.rest * 1000, total: nb.rest };
  },
  rest(v) { const R = S.W.rest; if (v === 'x' || !R) { S.W.rest = null; return; } R.end = Math.max(Date.now(), R.end + v * 1000); R.total = Math.max(1, R.total + +v); },
  finish() { const l = S.W.tickAt, idle = l && Date.now() - l > 18e5; open('finish', { at: idle ? l : Date.now(), idle, rpe: 0, upd: false }); }, rpe(n) { ui.sheet.rpe = +n; }, upd(v) { ui.sheet.upd = v === '1'; },
  askdiscard() { open('confirm', { t: '捨棄這次訓練？', p: '完成的組數不會留下紀錄。', yes: 'discard', y: '捨棄' }); }, discard() { const W = S.W, n = doneSets().length; S.W = null; ui.sheet = null; ui.tab = 'gym'; if (n) undo('已捨棄這次訓練', () => { if (S.W) return toast('已有新的訓練，無法復原'); S.W = W; ui.tab = 'work'; ui.over = []; toast('已復原'); }); },
  saveh() {
    const W = S.W, f = ui.sheet, min = finMin(), st0 = Math.min(W.start, f.at - min * 6e4), t = S.tpls.find(x => x.id === W.tpl);
    S.hist.push({ id: uid(), day: ymd(new Date(st0)), at: st0, name: W.name, note: (W.note || '').trim(), tpl: W.tpl, min, rpe: f.rpe, kcal: kcal(min, f.rpe, toKg(S.bw)), sets: doneSets() }); hWo(S.hist.at(-1)); S.hist.sort((a, b) => a.at - b.at);
    if (f.upd) { const bs = cleanBlocks(W.blocks); if (t) t.blocks = bs; else S.tpls.push({ id: uid(), name: W.name, blocks: bs }); }
    S.W = null; ui.sheet = null; ui.tab = 'home'; ui.nav = []; ui.day = null; toast('訓練已儲存');
  },
  metric(m) { ui.metric = m; }, day(d) { ui.day = d; }, bodyMode(m) { ui.bodyMode = m; }, prog(k) { ui.prog = k; ui.bar = null; }, bar(i) { ui.bar = ui.bar === +i ? null : +i; }, mm(k) { ui.mm = k; },
  hmenu(id) { open('hmenu', { id }); }, delh(id) { const h = S.hist.find(x => x.id === id); S.hist = S.hist.filter(x => x !== h); ui.sheet = null; if (ui.nav.at(-1)?.id === id) A.back(); const q = hk.q['w:' + id]; hWo(h, true); undo(`已刪除「${h.name}」`, () => { S.hist = [...S.hist, h].sort((a, b) => a.at - b.at); if (q) hk.q['w:' + id] = q; else delete hk.q['w:' + id]; keepHk(); toast('已復原'); }); },
  unit(u) { S.unit = u; }, forget(a, b) { delete S.learn[a][b]; }, resetlearn() { S.learn = {}; S.fac = {}; S.asked = {}; toast('已重設'); },
  wipe() { open('confirm', { t: '清空所有紀錄？', p: '範例和你記過的訓練、體重都會刪除。範本、自定動作、備註和設定會保留。', yes: 'wipe2', y: '清空' }); }, wipe2() { const old = { hist: S.hist, bwl: S.bwl, learn: S.learn, fac: S.fac, asked: S.asked }; Object.assign(S, { hist: [], bwl: [], learn: {}, fac: {}, asked: {} }); S.set.goals = S.set.goals.slice(-1); ui.sheet = null; undo('已清空紀錄', () => { if (S.hist.length) return toast('已有新的紀錄，無法復原'); Object.assign(S, old); toast('已復原'); }); },
  reset() { open('confirm', site() ? { t: '清除這支手機的資料？', p: '這個瀏覽器裡的紀錄、範本和設定會全部刪除，無法復原。要保留的話，請先匯出備份。', yes: 'reset2', y: '清除' } : bridge() ? { t: '清除這支手機的資料？', p: '這支手機上的紀錄會全部刪除。雲端備份和 Apple 健康裡的資料會保留，並且會登出。', yes: 'reset2', y: '清除' } : { t: '還原範例資料？', p: '你在原型裡做的修改會清掉。', yes: 'reset2', y: '還原' }); }, reset2() { const rv = S.rv; if (real() && sbridge()) sAsk('clear').catch(() => { }); clearTimeout(hT); hk = HK0(); keepHk(); if (bridge()) { clearTimeout(cloudT); cloudAsk('signOut').catch(() => { }); cloud = { email: '', rev: '', at: 0, sum: '', n: 0, state: '' }; keepCloud(); } S = fresh(); S.rv = rv; ui = { ...UI0, open: {}, nav: [], pos: {}, over: [] }; fix(); },
  jump(k) {
    ui.sheet = null; S.edit = null; S.rec = null; ui.nav = []; ui.over = []; if (k === 'ex') { ui.tab = 'trend'; over('ex', 'bench'); return; } if (k === 'set' || k === 'fit') { ui.tab = 'me'; go(k); return; } if (k === 'cal' || k === 'tpls') { ui.tab = 'me'; go(k); return; } if (k === 'wo') { ui.tab = 'home'; if (S.hist.length) go('wo', S.hist.at(-1).id); return; } if (['gym', 'home', 'trend', 'me'].includes(k)) { ui.tab = k; return; } if (k === 'coach') { ui.tab = 'gym'; open('coach'); return; }
    const t = S.tpls.find(t => t.name === '推日') || S.tpls[0]; if (k === 'edit') { if (t) A.edit(t.id); return; } if (!S.W) { if (!t?.blocks.length) return toast('先建立一份範本'); begin(t.name, t.id, t.blocks); } ui.tab = 'work';
    const b = S.W.blocks.find(b => k === 'sup' ? b.items.length > 1 : k === 'drp' ? b.drop : false); if (b) { ui.open[b.id] = true; goTo(b.id); } if (k === 'swap' && S.W.blocks.length) A.swap(active()?.k ?? 0, 0);
  }
};
const nval = s => { const v = parseFloat(String(s).replace(',', '.')); return isFinite(v) && v >= 0 ? v : null; };
const C = {
  name(v) { S.name = v.trim(); }, bw(v) { const n = nval(v); if (!n) return; S.bw = { v: n, u: S.unit }; const day = ymd(new Date()); S.bwl = [...S.bwl.filter(x => x.day !== day), { at: Date.now(), day, v: n, u: S.unit }]; hWt(day); }, exsel(v) { ui.ex = v; },
  w(v, c, k, ...x) { const n = nval(v); if (n != null) setVal(c, k, x.join(':'), 'w', { v: n, u: S.unit }); }, r(v, c, k, ...x) { const n = nval(v); if (n) setVal(c, k, x.join(':'), 'r', clamp(Math.round(n), 1, 999)); },
  rest(v, c, k, ...x) { const n = parseT(v); if (n != null && c === 'h') setVal(c, k, x.join(':'), 'rest', clamp(Math.round(n), 0, 3599)); else if (n != null) blkList(c)[k].rest = clamp(Math.round(n), 0, 900); },
  dn(v, c, k) { const n = nval(v); if (n) blkList(c)[k].drop.n = clamp(Math.round(n), 1, 6); }, dp(v, c, k) { const n = nval(v); if (n) blkList(c)[k].drop.pct = clamp(n, 5, 60); }, da(v, c, k) { blkList(c)[k].drop.all = v === '1'; }
};
C.wname = v => { if (S.W) S.W.name = v.trim() || '未命名'; }; C.wnote = v => { if (S.W) S.W.note = v; }; C.fmin = v => { const n = nval(v); if (n && ui.sheet) ui.sheet.min = clamp(Math.round(n), 1, 999); };
C.plv = v => { const n = nval(v); if (n != null) ui.sheet.v = n; }; C.plb = v => { S.set[S.unit === 'lb' ? 'barl' : 'bark'] = +v; };
C.d = (v, c, k, ...x) => { const n = parseT(v); if (n) setVal(c, k, x.join(':'), 'd', clamp(Math.round(n), 1, 35999)); };
C.km = (v, c, k, ...x) => { const n = nval(v); if (n != null) setVal(c, k, x.join(':'), 'km', clamp(distU() === 'mi' ? n * 1.609344 : n, 0, 999)); };
C.set = (v, k) => { S.set[k] = k === 'w0' ? +v : v; if (k === 'w0') S.set.goals = S.set.goals.map(g => ({ ...g, from: weekStart(g.from + 4 * 864e5) })); if (k === 'birth') S.set.hr = null; }; C.ui = (v, k) => { ui[k] = v; }; C.nx = (v, k) => { ui.sheet[k] = v; };
C.num = (v, k, lo, hi) => { const n = nval(v); S.set[k] = n ? clamp(n, +lo, +hi) : null; }; C.gby = v => setGoal(v === 'min' ? 150 : 3, v); C.gname = (v, id) => { S.set.gyms.find(g => g.id === id).name = v.trim() || '健身房'; };
const recAt = f => { const d = new Date(S.rec.at); f(d); if (+d > Date.now()) { toast('時間不能在未來'); return; } S.rec.at = +d; };
C.recday = v => { const [y, m, d] = v.split('-').map(Number); if (d) recAt(x => x.setFullYear(y, m - 1, d)); }; C.rectime = v => { const [h, m] = v.split(':').map(Number); if (m != null) recAt(x => x.setHours(h, m, 0, 0)); }; C.recmin = v => { const n = nval(v); if (n) S.rec.min = clamp(Math.round(n), 1, 999); };
C.range = (v, k) => { ui[k] = +v; ui.bar = null; };
function act(e) { if (Date.now() - swiped < 120) return; const t = e.target.closest?.('[data-a]'); if (!t || t.disabled) return; const [n, ...a] = t.dataset.a.split(':'); if (n === 'noop') return; if (!ui.sheet) { const r = t.getBoundingClientRect(), p = document.getElementById('phone').getBoundingClientRect(); ui.pr = [r.bottom - p.top + 6, r.right - p.left, p.width]; const q = (t.closest('.rowc,.hc,.ex') || t).getBoundingClientRect(); ui.src = [q.top - p.top, p.right - q.right, p.bottom - q.bottom, q.left - p.left]; } if (A[n](...a) !== false) render(); }
document.addEventListener('pointerdown', () => { down = true; }, true); for (const e of ['pointerup', 'pointercancel']) document.addEventListener(e, () => { down = false; }, true);
document.addEventListener('click', e => { if (e.target === sheetEl) { ui.sheet = null; render(); } else act(e); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); } if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('g.m')) { e.preventDefault(); act(e); } if (e.key === 'Enter' && e.target.dataset?.c) e.target.blur(); if (e.target.id === 'car' && /Arrow(Left|Right)/.test(e.key)) { e.preventDefault(); e.target.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * e.target.clientWidth }); } });
document.addEventListener('change', e => { if (e.target.id === 'imp') { importFile(e.target.files[0]); e.target.value = ''; return; } if (e.target.id === 'pic') { photo(e.target.files[0]); return; } const c = e.target.dataset?.c; if (!c) return; const [n, ...a] = c.split(':'); C[n](e.target.value, ...a); later(); });
document.addEventListener('compositionend', e => { if (e.target.id === 'q' || e.target.id === 'tq') filter(e.target); });
const filter = t => { if (t.id === 'q') { ui.sheet.q = t.value; document.getElementById('plist').innerHTML = pickList(t.value); } else { ui.tq = t.value; const fx = FX.before(null); document.getElementById('tlist').innerHTML = tplList(); FX.after(fx); } };
document.addEventListener('input', e => { if (e.target.dataset?.f && ui.sheet) ui.sheet[e.target.dataset.f] = e.target.value; if (/^t?q$/.test(e.target.id) && !e.isComposing) filter(e.target); const v = e.target.value; if (e.target.id === 'tname') { S.edit.name = v; save(); } if (e.target.id === 'ttags') { S.edit.tags = [...new Set(v.split(/[,，、]/).map(x => x.trim()).filter(Boolean))]; save(); }
  const f = { rn: 'name', rd: 'desc', rp: 'note' }[e.target.id]; if (f) { S.rec[f] = v; save(); } });
function photo(file) {   // shrunk, because the browser store is small
  if (!file) return; const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); if (!S.rec) return; const was = S.rec.pic; S.rec.pic = c.toDataURL('image/jpeg', .7); if (!save()) { S.rec.pic = was; toast('儲存空間不足，無法加入照片'); } render(); };
  im.onerror = () => toast('讀不到這張照片'); im.src = u;
}
// Swipe a set: right = tick or untick, left = delete.
// Touch uses touch events: a slanted swipe must be claimed at once, or iOS starts scrolling and cancels it.
let sw = null, swiped = 0;
const swStart = (t, x, y) => { const el = t.closest?.('[data-sw]'); if (!el) { sw = null; return; } const b = FX.at(el)[0]; el.getAnimations().forEach(a => a.cancel()); if (b) el.style.transform = `translateX(${b}px)`; sw = { el, x: x - b, y, dx: b, on: Math.abs(b) > 4 }; };
const swMove = (x, y) => { if (!sw) return false; const dx = x - sw.x, dy = y - sw.y; if (!sw.on) { if (Math.abs(dy) > Math.abs(dx)) { if (Math.abs(dy) > 8) sw = null; return false; } if (Math.abs(dx) < 6) return dx !== 0; sw.on = true; } sw.dx = clamp(dx, -110, 110); sw.el.style.transform = `translateX(${sw.dx}px)`; sw.el.style.opacity = 1 - Math.abs(sw.dx) / 260; return true; };
document.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && !e.button) gStart(e.target, e.clientX, e.clientY); }); document.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') gMove(e.clientX, e.clientY); });
document.addEventListener('touchstart', e => { if (e.touches.length === 1) gStart(e.target, e.touches[0].clientX, e.touches[0].clientY); else gEnd(false); }, { passive: true });
document.addEventListener('touchmove', e => { if (gMove(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
document.addEventListener('touchend', () => gEnd(true)); document.addEventListener('touchcancel', () => gEnd(false));
const swEnd = ok => {
  const s = sw; sw = null; if (!s?.on) return; swiped = Date.now(); const home = () => { s.el.style.transform = s.el.style.opacity = ''; if (!FX.calm()) FX.go(s.el, [{ transform: `translateX(${s.dx}px)` }, { transform: 'none' }], 460, FX.SPRING); };
  if (!ok || Math.abs(s.dx) < 70) return home(); const [c, k, ...x] = s.el.dataset.sw.split(':'); document.activeElement?.blur?.();
  if (s.dx > 0) { if (c !== 'w' || A.tick(k, ...x) === false) return home(); } else { const b = blkList(c)[k], n = b.sets; A.rmset(c, k, x.join(':').split('|')[0]); if (b.sets === n) return home(); }
  render();
};
// Hold an exercise name to drag its card. Cards fold while dragging, and the others make room.
let dg = null, holdT;
const dgStart = (t, x, y) => { clearTimeout(holdT); const h = t.closest?.('.ex .top'); if (!h || t.closest('[data-a^="tune:"]') || document.querySelectorAll('#app .ex').length < 2) return; dg = { x, y, el: h.closest('.ex') }; holdT = setTimeout(dgLift, 360); };
function dgLift() {
  const d = dg; if (!d?.el.isConnected) { dg = null; return; } const scr = d.el.closest('.scr'), all = [...scr.querySelectorAll('.ex')], old = all.map(e => e.getBoundingClientRect().top); document.activeElement?.blur?.(); d.on = true; d.scr = scr; d.all = all; d.k = all.indexOf(d.el); d.tune = d.el.querySelector('[data-a^="tune:"]').dataset.a.split(':')[1];
  scr.classList.add('sorting'); let r = d.el.getBoundingClientRect(); scr.scrollTop += r.top + r.height / 2 - d.y; d.top = scr.scrollTop; d.box = all.map(e => { const q = e.getBoundingClientRect(); return [q.top + q.height / 2, q.height + 12]; });
  if (!FX.calm()) all.forEach((e, i) => { const q = e.getBoundingClientRect().top; if (e !== d.el) FX.go(e, [{ transform: `translateY(${old[i] - q}px)` }, { transform: 'none' }], 360); }); d.el.classList.add('drag'); try { navigator.vibrate?.(12); } catch { } dgMove(d.y); d.raf = requestAnimationFrame(dgScroll);
}
function dgMove(y) { const d = dg; d.y = y; const off = y - d.box[d.k][0] + d.scr.scrollTop - d.top, c = d.box[d.k][0] + off, h = d.box[d.k][1]; let to = d.k; d.el.style.transform = `translateY(${off}px) scale(1.03)`; d.all.forEach((e, i) => { if (i === d.k) return; const m = i < d.k && c < d.box[i][0] ? h : i > d.k && c > d.box[i][0] ? -h : 0; if (m) to += i < d.k ? -1 : 1; e.style.transform = m ? `translateY(${m}px)` : ''; }); d.to = to; }
function dgScroll() { const d = dg; if (!d?.on) return; const p = document.getElementById('phone').getBoundingClientRect(), v = d.y < p.top + 120 ? d.y - p.top - 120 : d.y > p.bottom - 120 ? d.y - p.bottom + 120 : 0; if (v) { d.scr.scrollTop += v / 9; dgMove(d.y); } d.raf = requestAnimationFrame(dgScroll); }
function dgEnd(ok) {
  clearTimeout(holdT); const d = dg; dg = null; if (!d?.on) return; cancelAnimationFrame(d.raf); swiped = Date.now(); const L = blkList(d.tune), cur = d.tune === 'w' ? S.W.blocks[S.W.b]?.id : 0, prev = clone(L);
  if (ok && d.to !== d.k) { L.splice(d.to, 0, L.splice(d.k, 1)[0]); if (cur) S.W.b = Math.max(0, L.findIndex(b => b.id === cur)); undoList('已調整順序', d.tune, prev); } render(); goSoon(d.el.id);
}
const goSoon = id => setTimeout(() => { const e = document.getElementById(id), r = e?.getBoundingClientRect(); if (r && (r.top < 70 || r.top > innerHeight * .7)) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.ex .top')) e.preventDefault(); });
// Pull a sheet down by its header to close it.
let sd = null;
const sdStart = (t, y) => { const h = t.closest?.('.sh:not(.popm)>header'); if (!h || t.closest('button')) return; const el = h.parentNode, b = FX.at(el)[1]; el.getAnimations().forEach(a => a.cancel()); sd = { el, y: y - b, dy: b, v: 0, t: Date.now(), l: y }; };
const sdMove = y => { const n = Date.now(); sd.v = (y - sd.l) / Math.max(1, n - sd.t); sd.t = n; sd.l = y; sd.dy = Math.max(0, y - sd.y); sd.el.style.transform = `translateY(${sd.dy}px)`; };
const sdEnd = ok => { const d = sd; sd = null; if (!d) return; if (ok && (d.dy > 120 || d.v > .6 && d.dy > 20)) { ui.sheet = null; render(); } else { d.el.style.transform = ''; if (!FX.calm() && d.dy) FX.go(d.el, [{ transform: `translateY(${d.dy}px)` }, { transform: 'none' }], 420, FX.SPRING); } };
const gStart = (t, x, y) => { swStart(t, x, y); dgStart(t, x, y); sdStart(t, y); }, gEnd = ok => { sdEnd(ok); dgEnd(ok); swEnd(ok); };
const gMove = (x, y) => { if (sd) { sdMove(y); return true; } if (dg?.on) { dgMove(y); return true; } if (dg && Math.hypot(x - dg.x, y - dg.y) > 8) { clearTimeout(holdT); dg = null; } return swMove(x, y); };
document.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') gEnd(true); }); document.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') gEnd(false); });
document.addEventListener('focusin', e => { if (e.target.matches('.tb input')) e.target.select(); });
setInterval(() => {
  const W = S?.W; if (!W) return; const R = W.rest, s = R ? Math.ceil((R.end - Date.now()) / 1000) : 0, el = document.getElementById('elapsed'), mt = document.getElementById('mt'), run = clock((Date.now() - W.start) / 1000);
  if (el) el.textContent = run; if (mt) mt.textContent = s > 0 ? mmss(Math.max(0, R.total - s)) : run;
  if (R && s <= 0) { W.rest = null; tone(3); try { if (S.set.vib) navigator.vibrate?.(200); } catch { } toast('休息結束，開始下一組'); const typing = document.activeElement?.matches?.('input'); if (!ui.sheet && !typing) render(); else document.querySelector('.rs')?.remove(); }
  else if (R) { const cd = document.getElementById('cd'); if (cd) { cd.textContent = mmss(Math.max(0, R.total - s)); document.getElementById('cb').style.width = clamp(100 - s / R.total * 100, 0, 100) + '%'; } }
}, 250);
const jump = document.getElementById('jump'); if (jump) jump.innerHTML = [['gym', '健身運動'], ['work', '訓練中'], ['sup', '超級組'], ['drp', '遞減組'], ['swap', '換動作'], ['edit', '編輯範本'], ['home', '主頁'], ['wo', '單次健身記錄'], ['cal', '日曆'], ['tpls', '範本'], ['trend', '趨勢'], ['me', '帳戶與設定'], ['ex', '動作說明'], ['fit', '健身個人檔案'], ['set', '設定'], ['coach', '教練']].map(([k, t]) => btn('jump:' + k, t)).join('');
const sizeRO = new ResizeObserver(() => { if (S) { drawRests(); drawHr(); drawBars(); drawRadar(); drawLine(); } FX.marks(); }); sizeRO.observe(document.getElementById('phone'));

// Older saves have no settings; the weekly goal starts this week, so earlier weeks keep their streak.
function fix() {
  S.set = { ...SET0(), ...S.set }; if (!S.set.goals.length) S.set.goals = [{ from: weekStart(Date.now()), n: 3, by: 'n' }];
  S.custom ||= {}; S.learn ||= {}; S.fac ||= {}; S.asked ||= {}; S.exn ||= {}; S.bwl ||= []; S.bw ||= { v: 70, u: 'kg' }; S.unit ||= 'kg';
  for (const x of [S.edit, S.W, ...S.tpls]) for (const b of x?.blocks || []) b.ov ||= {};
}
// The second copy is used when it is newer than what the web view still has, for example after its storage was cleared.
async function start(d) {
  if (sbridge() && !d?.S) { let cur = null; try { cur = JSON.parse(localStorage.getItem(KEY)); } catch { } const ok = cur?.tpls && cur?.hist;
    try { const r = await Promise.race([sAsk('get', { rev: ok ? cur.rv || 0 : -1 }), new Promise((_, no) => setTimeout(no, 2500, Error('slow')))]); if (r?.ok && r.text) { const o = JSON.parse(r.text); if (o.tpls && o.hist) { try { localStorage.setItem(KEY, r.text); } catch { } d = { S: o, ui: o.W ? { tab: 'work' } : {}, back: !ok }; } } } catch { } }
  boot(d); if (d?.back && S.hist.length) toast(`已從手機的副本找回 ${S.hist.length} 次訓練`);
}
function boot(d) {
  if (d?.S) { S = d.S; ui = { ...UI0, nav: [], pos: {}, over: [], ...d.ui }; } else { try { S = JSON.parse(localStorage.getItem(KEY)); } catch { } if (S?.W) ui.tab = 'work'; }
  if (!S?.tpls || !S.hist) S = fresh(); fix(); if (S.rec && S.rec.min == null) S.rec.min = S.hist.find(h => h.id === S.rec.id)?.min || 60;
  if (S.W?.rest && !S.W.rest.total) S.W.rest.total = 90;
  render(); if (ui.tab === 'work') showCur(); if (hOn()) hSoon(1500);
}
// Another tab saved: take its data, so this one cannot overwrite it with an older copy.
window.addEventListener('storage', e => { if (e.key !== KEY || !e.newValue || !document.hidden) return; try { const n = JSON.parse(e.newValue); if (!n.hist || !n.tpls) return; clearTimeout(saveT); saveT = null; S = n; fix(); ui.sheet = null; if (S.W) S.W.blocks.forEach(b => b.done ||= {}); render(); } catch { } });
try { navigator.storage?.persist?.()?.catch?.(() => { }); } catch { }
const hot = window.claude?.hot;
hot?.snapshot(() => ({ S, ui }));
hot?.ready ? hot.ready(start) : start(hot?.data);
}
