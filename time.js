'use strict';
// Мережа часу — окрема від мережі курсу (course.js): вгадує КОЛИ, а не КУДИ.
//  1) скільки хвилин ціль летітиме від точки з каналу до місця за D км (швидкість саме цієї цілі): для руху значка й «до вас ~N хв»;
//  2) чи канал ще назве для цієї цілі нове місце, коли він мовчить s хвилин: щоб значок вчасно блід («ймовірно, загроза минула»).
//     Модель тривоги не знімає й значка не прибирає — лише змінює вигляд і підпис; відбій каналу завжди сильніший.
// Окремі ваги, окремий файл стану (time-model.json), окремий вимикач (TIME_NET=off). Якщо моделі немає або вона не довела,
// що краща за теперішній розрахунок, карта рахує як раніше.
const R = Math.PI / 180;
const km = (a, b) => { const dl = (b.lat - a.lat) * R, dn = (b.lon - a.lon) * R, x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const COARSE = new Set(['громада', 'місто', 'центр', 'район', 'область']);
const GRP = ty => ty === 'drone' ? 0 : ty === 'fpv' ? 1 : -1;
const VMAX = [300, 120];     // км/год: швидше — інша ціль або перелік місць (час у дописах — до хвилини, тож +1 хв запасу)
const mn = t => Math.round(t / 60000);

// ---------- маленька нейромережа: входи → 16 (tanh) → 1 ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function newMLP(nin, H, seed) { const r = rng(seed), W1 = new Float64Array(nin * H), b1 = new Float64Array(H), W2 = new Float64Array(H);
  for (let i = 0; i < W1.length; i++) W1[i] = (r() * 2 - 1) * Math.sqrt(1 / nin); for (let i = 0; i < H; i++) W2[i] = (r() * 2 - 1) * Math.sqrt(1 / H);
  return { nin, H, W1, b1, W2, b2: 0 }; }
function fwd(m, x, hid) { let o = m.b2; for (let j = 0; j < m.H; j++) { let z = m.b1[j]; for (let i = 0; i < m.nin; i++) z += m.W1[j * m.nin + i] * x[i]; const h = Math.tanh(z); if (hid) hid[j] = h; o += m.W2[j] * h; } return o; }
// навчання: Adam, втрати — Губер (δ) для регресії або логістичні для «так/ні»; рання зупинка на налаштувальній частині
function train(m, tr, tu, o = {}) { const it = trainG(m, tr, tu, o); let r; do r = it.next(); while (!r.done); return r.value; }
// те саме кроками: після кожних ~40 пакетів віддає керування, щоб сервер не зависав під час навчання
function* trainG(m, tr, tu, o = {}) {
  if (o.tau != null) { const tau = o.tau; o = { ...o, _q: true };   // квантиль: «щонайменше так швидко» (для «до вас ~N хв» — не пізніше, ніж насправді)
    o.lossF = (p, y) => { const d = y - p; return Math.max(tau * d, (tau - 1) * d); }; o.gradF = (p, y) => p > y ? 1 - tau : -tau; }
  const loss = o.lossF || (o.logit ? (p, y) => { const q = 1 / (1 + Math.exp(-p)); return -(y * Math.log(q + 1e-9) + (1 - y) * Math.log(1 - q + 1e-9)); } : (p, y) => { const d = Math.abs(p - y), h = o.delta || 0.5; return d <= h ? d * d / 2 : h * (d - h / 2); });
  const grad = o.gradF || (o.logit ? (p, y) => 1 / (1 + Math.exp(-p)) - y : (p, y) => { const d = p - y, h = o.delta || 0.5; return Math.max(-h, Math.min(h, d)); });
  const P = [m.W1, m.b1, m.W2], M = P.map(a => new Float64Array(a.length)), V = P.map(a => new Float64Array(a.length)); let mb = 0, vb = 0;
  const lr = o.lr || 0.01, b1 = 0.9, b2 = 0.999, l2 = o.l2 || 1e-4, B = 64, r = rng(o.seed || 5), hid = new Float64Array(m.H);
  const evalOn = set => { let s = 0; for (const e of set) s += loss(fwd(m, e.x), e.y) * (e.w || 1); return s / Math.max(1, set.length); };
  let best = Infinity, bestW = null, bad = 0, step = 0, ep = 0;
  const idx = tr.map((_, i) => i);
  for (ep = 0; ep < (o.epochs || 60); ep++) {
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (let s0 = 0; s0 < idx.length; s0 += B) {
      const G = P.map(a => new Float64Array(a.length)); let gb = 0, n = 0;
      for (let s = s0; s < Math.min(idx.length, s0 + B); s++) { const e = tr[idx[s]], p = fwd(m, e.x, hid), g = grad(p, e.y) * (e.w || 1); n++; gb += g;
        for (let j = 0; j < m.H; j++) { G[2][j] += g * hid[j]; const gh = g * m.W2[j] * (1 - hid[j] * hid[j]); G[1][j] += gh; for (let i = 0; i < m.nin; i++) G[0][j * m.nin + i] += gh * e.x[i]; } }
      step++; const c1 = 1 - b1 ** step, c2 = 1 - b2 ** step;
      for (let k = 0; k < 3; k++) { const a = P[k], g = G[k], mm = M[k], vv = V[k]; for (let i = 0; i < a.length; i++) { const gi = g[i] / n + (k !== 1 ? l2 * a[i] : 0); mm[i] = b1 * mm[i] + (1 - b1) * gi; vv[i] = b2 * vv[i] + (1 - b2) * gi * gi; a[i] -= lr * (mm[i] / c1) / (Math.sqrt(vv[i] / c2) + 1e-8); } }
      const gi = gb / n; mb = b1 * mb + (1 - b1) * gi; vb = b2 * vb + (1 - b2) * gi * gi; m.b2 -= lr * (mb / c1) / (Math.sqrt(vb / c2) + 1e-8);
      if (step % 40 === 0) yield;
    }
    yield; if (tu && tu.length) { const l = evalOn(tu); if (l < best - 1e-6) { best = l; bad = 0; bestW = { W1: Float64Array.from(m.W1), b1: Float64Array.from(m.b1), W2: Float64Array.from(m.W2), b2: m.b2, ep }; } else if (++bad >= (o.patience || 6)) break; }
  }
  if (bestW) { m.W1 = bestW.W1; m.b1 = bestW.b1; m.W2 = bestW.W2; m.b2 = bestW.b2; }
  return { ep: bestW ? bestW.ep + 1 : ep, loss: best };
}
const ens = (E, x) => E.reduce((a, m) => a + fwd(m, x), 0) / E.length;

// ---------- сонце (день / ніч): FPV уночі летять інакше ----------
function sunAlt(t, lat = 47.6, lon = 34.4) { const d = new Date(t), j = (t / 864e5) + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * j) * R, q = 280.459 + 0.98564736 * j, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * j) * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), gmst = (18.697374558 + 24.06570982441908 * j) % 24, ha = ((gmst * 15 + lon) * R - ra);
  return Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha)) / R; }

// ---------- 1) час польоту ----------
const ACC = ['точка', "об'єкт", 'вулиця', 'село', 'водосховище'];
// ознаки: тип, відстань, крок, швидкість цієї цілі на попередніх відрізках, скільки вже летить, звідки (водосховище, вулиця, село), день/ніч, де
function legX(r) {
  const x = new Float64Array(18), g = GRP(r.ty);
  x[0] = g; x[1] = Math.log1p(r.D) - 1; x[2] = (r.k - 1) / 2;
  x[3] = r.pm ? 1 : 0; x[4] = r.pm ? Math.log(r.pm / 60) : 0; x[5] = r.lv ? 1 : 0; x[6] = r.lv ? Math.log(r.lv / 60) : 0;
  x[7] = Math.log1p(r.el) / 4; x[8] = Math.min(r.np, 10) / 10;
  ACC.forEach((a, i) => { x[9 + i] = r.acc === a ? 1 : 0; });
  const s = sunAlt(r.t); x[14] = s > 3 ? 1 : s < -6 ? -1 : 0; x[15] = Math.sin(2 * Math.PI * r.hr / 24);
  x[16] = (r.lat - 47.6) * 5; x[17] = (r.lon - 34.3) * 3;
  return x;
}
// перельоти однієї цілі для навчання часу: від точки i до i+k (k = 1…3), пряма відстань і скільки хвилин минуло
function legsOf(e) {
  const g = GRP(e.type); if (g < 0 || e.scatter || !e.pts) return [];
  const p = []; for (const q of e.pts) { if (!q || COARSE.has(q.acc) || !isFinite(q.lat)) continue; const l = p[p.length - 1]; if (l && km(l, q) < 0.15) continue; p.push(q); }
  const out = [], legs = [], t0 = p.length ? mn(p[0].t) : 0;
  for (let i = 0; i < p.length; i++) {
    const prior = legs.filter(l => l.j <= i).map(l => l.v), pm = prior.length ? prior.slice().sort((u, w) => u - w)[prior.length >> 1] : null, lv = prior.length ? prior[prior.length - 1] : null;
    for (let k = 1; k <= 3 && i + k < p.length; k++) { const a = p[i], b = p[i + k], D = km(a, b), dt = mn(b.t) - mn(a.t);
      if (D < 0.3 || dt < 1 || dt > 40 || D / ((dt + 1) / 60) > VMAX[g]) continue;           // той самий допис (та сама хвилина) — не переліт
      if (b.acc === 'водосховище' && i > 0) continue;                                         // новий виліт посеред цілі
      out.push({ ty: e.type, t: a.t, k, D, dt, pm, lv, np: i + 1, el: mn(a.t) - t0, acc: a.acc, lat: a.lat, lon: a.lon, hr: new Date(a.t + 2 * 3600e3).getUTCHours(), ev: e.id }); }
    if (i + 1 < p.length) { const D = km(p[i], p[i + 1]), dt = mn(p[i + 1].t) - mn(p[i].t); if (dt >= 1 && D >= 0.3 && D / ((dt + 1) / 60) <= VMAX[g]) legs.push({ j: i + 1, v: D / dt * 60 }); }
  }
  return out;
}
// теперішній розрахунок карти (public/index.html, PRED): FPV 50–60 км/год, шахед 110–650, типова — 55 і 185
const PRED = [{ min: 110, typ: 185, max: 650 }, { min: 50, typ: 55, max: 60 }];
function nowSpeed(r) { const c = PRED[GRP(r.ty)]; const v = r.pm && r.pm > c.min * 0.5 && r.pm < c.max * 1.6 ? r.pm : c.typ; return Math.max(c.min, Math.min(c.max, v)); }

// ---------- 2) чи канал ще назве нове місце (ціль ще летить) ----------
// Для кожної точки з каналу: скільки хвилин до наступного рядка і що в ньому — нове місце (ціль ще летить) чи кінець
// («впав», «сигнал зник», «вилетів за межі», «збито»). Рядки «мовчить s хв» для s = 1…до наступного рядка: чи буде ще нове місце.
function silencesOf(e) {
  const g = GRP(e.type); if (g < 0 || e.scatter || !e.pts || !e.pts.length || !e.end || e.end.t == null) return [];
  const tm = [...new Set(e.pts.map(p => mn(p.t)))].sort((a, b) => a - b), te = mn(e.end.t), out = [];
  const t0 = tm[0];
  for (let i = 0; i < tm.length; i++) {
    const nx = i + 1 < tm.length ? tm[i + 1] : null, gap = nx != null ? nx - tm[i] : te - tm[i], more = nx != null ? 1 : 0;
    if (gap < 1) continue;
    const last = e.pts.filter(p => mn(p.t) <= tm[i]).pop();
    out.push({ ty: e.type, t: tm[i] * 60000, gap, more, np: i + 1, el: tm[i] - t0, acc: last.acc, lat: last.lat, lon: last.lon, hr: new Date(tm[i] * 60000 + 2 * 3600e3).getUTCHours(), stale: !!e.end.stale, ev: e.id });
  }
  return out;
}
function silX(r, s) {
  const x = new Float64Array(15), g = GRP(r.ty);
  x[0] = g; x[1] = Math.log1p(s) - 1.5; x[2] = s / 20; x[3] = Math.min(r.np, 10) / 10; x[4] = Math.log1p(r.el) / 4;
  ACC.forEach((a, i) => { x[5 + i] = r.acc === a ? 1 : 0; }); x[10] = COARSE.has(r.acc) ? 1 : 0;
  const sa = sunAlt(r.t); x[11] = sa > 3 ? 1 : sa < -6 ? -1 : 0; x[12] = Math.sin(2 * Math.PI * r.hr / 24);
  x[13] = (r.lat - 47.6) * 5; x[14] = (r.lon - 34.3) * 3;
  return x;
}
const SMAX = [90, 20];   // хв: довше карта тримає ціль як активну (MAX_ACTIVE) — шахед 90, FPV 20
function silRows(list) { const out = []; for (const r of list) { const g = GRP(r.ty); for (let s = 1; s <= Math.min(r.gap, SMAX[g]); s++) out.push({ r, s, y: r.more ? 1 : 0 }); } return out; }

// ---------- модель часу: навчання, перевірка, прогноз ----------
const K_ENS = 3, H = 16, NIN = 18, TAU = 0.3;
const tMin = (E, x) => Math.max(0.2, Math.exp(ens(E, x)) - 0.5);
// rows — перельоти legsOf, упорядковані за часом. Перевірка чесна: вчиться на старших 80% (з них останні 12% — коли зупинитись),
// вгадує новіші 20%; порівняння з теперішнім розрахунком карти на тих самих перельотах. Остаточна — на всіх.
function* trainTimeSteps(rows, o = {}) {
  const all = rows.filter(r => GRP(r.ty) === 1).slice().sort((a, b) => a.t - b.t).slice(-(o.max || 40000));   // лише FPV: для шахедів на історії 2026 мережа не краща
  const stat = { n: all.length, at: Date.now() };
  if (all.length < 400) return { E: null, Q: null, stat: { ...stat, why: 'замало перельотів: ' + all.length + ' з 400' }, better: false };
  const c2 = o.fold ? o.fold[0] : Math.floor(all.length * 0.8), c1 = Math.floor(c2 * 0.88), va = all.slice(c2, o.fold ? o.fold[1] : all.length);
  const mk = s => s.map(r => ({ x: legX(r), y: Math.log(r.dt + 0.5) }));
  const eps = [], fit = function* (tr, tu, opt) { const X = {}, E = []; for (let k = 0; k < K_ENS; k++) { const m = newMLP(NIN, H, 7 + k * 31), r = yield* trainG(m, X.tr || (X.tr = mk(tr)), tu ? X.tu || (X.tu = mk(tu)) : null, { seed: 3 + k, epochs: opt.epochs || 40, lr: 0.005, ...opt }); if (tu) eps.push(r.ep); E.push(m); yield; } return E; };
  const E0 = yield* fit(all.slice(0, c1), all.slice(c1, c2), {}), Q0 = yield* fit(all.slice(0, c1), all.slice(c1, c2), { tau: TAU });
  const ev = evalTime({ E: E0, Q: Q0 }, va); Object.assign(stat, { ev, nTrain: c1, nVal: va.length });
  // вмикаємо лише якщо на найновіших перельотах точніша за теперішній розрахунок (і середня похибка, і частка «±1 хв»)
  const better = ev.n >= 50 && ev.mae < ev.maeNow - 0.05 && ev.w1 >= ev.w1Now;
  stat.better = better; if (!better) stat.why = 'на найновіших перельотах не точніша за теперішній розрахунок';
  if (o.noFinal) return { E: E0, Q: Q0, stat, better, lastT: all[all.length - 1].t };
  const ep = Math.max(3, eps.sort((a, b) => a - b)[eps.length >> 1] || 10);   // стільки епох, скільки дала перевірка
  const E = yield* fit(all, null, { epochs: ep }), Q = yield* fit(all, null, { tau: TAU, epochs: ep });
  return { E, Q, stat, better, lastT: all[all.length - 1].t };
}
function trainTime(rows, o) { const it = trainTimeSteps(rows, o); let r; do r = it.next(); while (!r.done); return r.value; }
async function trainTimeAsync(rows, o) { const it = trainTimeSteps(rows, o); let r; do { r = it.next(); if (!r.done) await new Promise(res => setImmediate(res)); } while (!r.done); return r.value; }
// похибка в хвилинах на перельотах: мережа (медіана) проти теперішнього розрахунку; «рання» оцінка — частка, коли насправді не раніше
function evalTime(m, rows) {
  let n = 0, ae = 0, aeN = 0, w1 = 0, w1N = 0, early = 0, earlyN = 0;
  for (const r of rows) { if (GRP(r.ty) !== 1) continue; const x = legX(r), t = tMin(m.E, x), tq = m.Q ? tMin(m.Q, x) : t, tn = r.D / nowSpeed(r) * 60;
    n++; ae += Math.abs(t - r.dt); aeN += Math.abs(tn - r.dt); if (Math.abs(t - r.dt) <= 1) w1++; if (Math.abs(tn - r.dt) <= 1) w1N++; if (r.dt >= tq) early++; if (r.dt >= tn) earlyN++; }
  const f = x => +(x / Math.max(1, n)).toFixed(2), pc = x => Math.round(x / Math.max(1, n) * 100);
  return { n, mae: f(ae), maeNow: f(aeN), w1: pc(w1), w1Now: pc(w1N), early: pc(early), earlyNow: pc(earlyN) };
}
// прогноз для живої FPV: хвилини до місця за 1 / 2,5 / 5 км (медіана) і «рання» оцінка (насправді не раніше ~у 70%)
const DREF = [1, 2.5, 5];
function timeOf(m, e, now = Date.now()) {
  if (!m || !m.E || !m.better || GRP(e.type) !== 1 || e.scatter || e.nopos || !e.pts) return null;
  const p = []; for (const q of e.pts) { if (!q || COARSE.has(q.acc) || !isFinite(q.lat)) continue; const l = p[p.length - 1]; if (l && km(l, q) < 0.15) continue; p.push(q); }
  if (!p.length) return null;
  const legs = []; for (let i = 1; i < p.length; i++) { const D = km(p[i - 1], p[i]), dt = mn(p[i].t) - mn(p[i - 1].t); if (dt >= 1 && D >= 0.3 && D / ((dt + 1) / 60) <= VMAX[1]) legs.push(D / dt * 60); }
  const a = p[p.length - 1], pm = legs.length ? legs.slice().sort((u, w) => u - w)[legs.length >> 1] : null;
  const base = { ty: e.type, t: a.t, k: 1, pm, lv: legs.length ? legs[legs.length - 1] : null, np: p.length, el: mn(a.t) - mn(p[0].t), acc: a.acc, lat: a.lat, lon: a.lon, hr: new Date(a.t + 2 * 3600e3).getUTCHours() };
  const m1 = DREF.map(D => +tMin(m.E, legX({ ...base, D })).toFixed(2)), q1 = DREF.map((D, i) => +Math.min(m1[i], m.Q ? tMin(m.Q, legX({ ...base, D })) : m1[i]).toFixed(2));
  return { v: Math.round(2.5 / m1[1] * 60), m: m1, q: q1, d: DREF };
}
const ser = E => E && E.map(m => ({ nin: m.nin, H: m.H, W1: Array.from(m.W1, x => +x.toFixed(5)), b1: Array.from(m.b1, x => +x.toFixed(5)), W2: Array.from(m.W2, x => +x.toFixed(5)), b2: +m.b2.toFixed(5) }));
const des = E => E && E.map(m => ({ nin: m.nin, H: m.H, W1: Float64Array.from(m.W1), b1: Float64Array.from(m.b1), W2: Float64Array.from(m.W2), b2: m.b2 }));
function serializeTime(m) { return m && m.E ? { v: 1, nin: NIN, E: ser(m.E), Q: ser(m.Q), stat: m.stat, better: !!m.better, lastT: m.lastT || null, at: m.at || Date.now() } : null; }
function deserializeTime(o) { if (!o || o.v !== 1 || o.nin !== NIN || !Array.isArray(o.E)) return null; return { E: des(o.E), Q: des(o.Q), stat: o.stat, better: !!o.better, lastT: o.lastT, at: o.at }; }

// компактний запис перельоту (стартові дані й кеш сервера)
const packLeg = r => [mn(r.t), r.k, Math.round(r.D * 1000), r.dt, r.pm ? Math.round(r.pm) : -1, r.lv ? Math.round(r.lv) : -1, r.np, r.el, ACC.indexOf(r.acc), Math.round(r.lat * 1e5), Math.round(r.lon * 1e5)];
const unpackLeg = a => ({ ty: 'fpv', t: a[0] * 60000, k: a[1], D: a[2] / 1000, dt: a[3], pm: a[4] < 0 ? null : a[4], lv: a[5] < 0 ? null : a[5], np: a[6], el: a[7], acc: ACC[a[8]] || '', lat: a[9] / 1e5, lon: a[10] / 1e5, hr: new Date(a[0] * 60000 + 2 * 3600e3).getUTCHours() });
const legKey = r => mn(r.t) + '|' + r.k + '|' + Math.round(r.D * 1000) + '|' + r.dt;
module.exports = { packLeg, unpackLeg, legKey, trainTime, trainTimeAsync, trainTimeSteps, evalTime, timeOf, serializeTime, deserializeTime, DREF, TAU, km, GRP, legX, legsOf, nowSpeed, silencesOf, silX, silRows, SMAX, newMLP, fwd, train, ens, sunAlt, PRED, mn };
