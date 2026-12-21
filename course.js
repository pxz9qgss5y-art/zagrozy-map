'use strict';
// ===================== Нейромережа ймовірного курсу =====================
// Невелика нейронна мережа (багатошаровий перцептрон 15 → 24 → 24 → 16), написана тут же, без бібліотек.
// Вчиться на підтверджених каналами перельотах: «ціль була тут, перед тим — там, о такій годині; куди вона полетіла далі».
// Видає ймовірність для кожного з 16 напрямків (кожен по 22,5°). Звідси — ймовірний курс і впевненість.
//
// Чесність: модель не вигадує курс там, де не вчилась.
//  • доки підтверджених перельотів замало, модель не навчається зовсім;
//  • навчена модель вважається надійною, лише якщо на відкладених (не показаних їй) перельотах вгадує напрямок
//    краще, ніж просте «летить далі тим самим курсом»;
//  • впевненість зменшується, якщо поруч із ціллю в навчальних даних мало перельотів цього типу.
// Якщо щось із цього не так — курсу немає, і карта рухає ціль по-старому (коротка інерція за останніми точками).

const R = Math.PI / 180, SECT = 16, SW = 360 / SECT;
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const brg = (a, b) => { const y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R),
  x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R); return (Math.atan2(y, x) / R + 360) % 360; };
const dest = (p, b, d) => { const k = d / 6371, la = p.lat * R, lo = p.lon * R, t = b * R;
  const la2 = Math.asin(Math.sin(la) * Math.cos(k) + Math.cos(la) * Math.sin(k) * Math.cos(t));
  const lo2 = lo + Math.atan2(Math.sin(t) * Math.sin(k) * Math.cos(la), Math.cos(k) - Math.sin(la) * Math.sin(la2)); return { lat: la2 / R, lon: lo2 / R }; };
const angD = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// групи цілей: у шахедів і FPV різні звички, решта БпЛА — окремо
const GROUP = t => t === 'drone' ? 0 : t === 'fpv' ? 1 : 2;
// які цілі вчать модель (ракети, КАБ і обстріли — ні: інша фізика)
const LEARNS = t => !['missile', 'kab', 'arty', 'plane', 'heli'].includes(t);
// найдовший правдоподібний перехід між сусідніми повідомленнями (км) і найдовша пауза (хв)
const HOP = { 0: [40, 30], 1: [8, 12], 2: [20, 20] };
const COARSE = new Set(['громада', 'місто', 'водосховище', 'центр', 'неточно']);   // таке місце не годиться для навчання напрямку

const NIN = 15, NH = 24;
// ---------- Ознаки ----------
// hist: до 3 точок {lat, lon, t} від старішої до поточної; box: межі району {S, W, N, E}
function features(ty, hist, box) {
  const c = hist[hist.length - 1], g = GROUP(ty), x = new Float64Array(NIN);
  x[g] = 1;
  x[3] = (c.lat - (box.N + box.S) / 2) / ((box.N - box.S) / 2 || 1);
  x[4] = (c.lon - (box.E + box.W) / 2) / ((box.E - box.W) / 2 || 1);
  const hr = (((c.t / 3600e3) + 2) % 24) * 15 * R;   // година за Києвом (зимовий час; година туди-сюди не важить)
  x[5] = Math.sin(hr); x[6] = Math.cos(hr);
  const p = hist[hist.length - 2], pp = hist[hist.length - 3];
  if (p && km(p, c) > 0.1) { const b = brg(p, c) * R, d = km(p, c), dt = Math.max(0, (c.t - p.t) / 60000);
    x[7] = 1; x[8] = Math.sin(b); x[9] = Math.cos(b); x[10] = Math.log1p(d) / 3; x[11] = Math.min(1.5, Math.log1p(dt) / 3); }
  if (p && pp && km(pp, p) > 0.1 && x[7]) { const b = brg(pp, p) * R; x[12] = 1; x[13] = Math.sin(b); x[14] = Math.cos(b); }
  return x;
}
const sectorOf = b => Math.round(((b % 360) + 360) % 360 / SW) % SECT;

// ---------- Випадкові числа з зерном: однакові результати при однакових даних ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Мережа ----------
function newNet(seed = 7) {
  const r = rng(seed), sizes = [NIN, NH, NH, SECT], L = [];
  for (let i = 0; i < 3; i++) { const n = sizes[i], m = sizes[i + 1], s = Math.sqrt(6 / (n + m)), W = new Float64Array(n * m), b = new Float64Array(m);
    for (let k = 0; k < W.length; k++) W[k] = (r() * 2 - 1) * s; L.push({ n, m, W, b }); }
  return { L };
}
function forward(net, x, keep) {
  let a = x; const acts = [x];
  for (let i = 0; i < net.L.length; i++) { const { n, m, W, b } = net.L[i], z = new Float64Array(m);
    for (let j = 0; j < m; j++) { let s = b[j]; const o = j * n; for (let k = 0; k < n; k++) s += W[o + k] * a[k]; z[j] = s; }
    if (i < net.L.length - 1) for (let j = 0; j < m; j++) z[j] = Math.tanh(z[j]);
    else { let mx = -Infinity; for (let j = 0; j < m; j++) mx = Math.max(mx, z[j]); let s = 0; for (let j = 0; j < m; j++) { z[j] = Math.exp(z[j] - mx); s += z[j]; } for (let j = 0; j < m; j++) z[j] /= s; }
    a = z; if (keep) acts.push(z); }
  return keep ? acts : a;
}
// м'яка мітка: правильний сектор і трохи сусідніх (напрямок у каналах приблизний)
function softTarget(y) { const q = new Float64Array(SECT); let s = 0;
  for (let j = 0; j < SECT; j++) { const d = Math.min(Math.abs(j - y), SECT - Math.abs(j - y)); q[j] = Math.exp(-d * d / (2 * 0.8 * 0.8)); s += q[j]; }
  for (let j = 0; j < SECT; j++) q[j] /= s; return q; }

// Навчання: Adam, пакети по 32, рання зупинка за втратою на відкладених даних.
// Генератор віддає керування після кожного шматка роботи — сервер не «зависає» під час навчання.
function* trainSteps(net, tr, va, o = {}) {
  const lr = o.lr || 0.01, epochs = o.epochs || 40, bs = 32, l2 = 1e-4, r = rng(o.seed || 11);
  const grads = net.L.map(l => ({ W: new Float64Array(l.W.length), b: new Float64Array(l.b.length) }));
  const mom = net.L.map(l => ({ mW: new Float64Array(l.W.length), vW: new Float64Array(l.W.length), mb: new Float64Array(l.b.length), vb: new Float64Array(l.b.length) }));
  let step = 0, best = Infinity, bestW = null, bad = 0, work = 0;
  const idx = tr.map((_, i) => i);
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (let s0 = 0; s0 < idx.length; s0 += bs) {
      for (const g of grads) { g.W.fill(0); g.b.fill(0); }
      const end = Math.min(idx.length, s0 + bs);
      for (let s = s0; s < end; s++) {
        const smp = tr[idx[s]], acts = forward(net, smp.x, true), q = smp.q || (smp.q = softTarget(smp.y));
        let d = new Float64Array(SECT); const out = acts[acts.length - 1];
        for (let j = 0; j < SECT; j++) d[j] = out[j] - q[j];
        for (let i = net.L.length - 1; i >= 0; i--) {
          const { n, m, W } = net.L[i], a = acts[i], g = grads[i], dn = new Float64Array(n);
          for (let j = 0; j < m; j++) { const dj = d[j]; if (!dj) continue; g.b[j] += dj; const o2 = j * n; for (let k = 0; k < n; k++) { g.W[o2 + k] += dj * a[k]; dn[k] += W[o2 + k] * dj; } }
          if (i > 0) for (let k = 0; k < n; k++) dn[k] *= 1 - a[k] * a[k];
          d = dn;
        }
      }
      step++; const B = end - s0, c1 = 1 - Math.pow(0.9, step), c2 = 1 - Math.pow(0.999, step);
      net.L.forEach((l, i) => { const g = grads[i], M = mom[i];
        for (let k = 0; k < l.W.length; k++) { const gr = g.W[k] / B + l2 * l.W[k]; M.mW[k] = 0.9 * M.mW[k] + 0.1 * gr; M.vW[k] = 0.999 * M.vW[k] + 0.001 * gr * gr; l.W[k] -= lr * (M.mW[k] / c1) / (Math.sqrt(M.vW[k] / c2) + 1e-8); }
        for (let k = 0; k < l.b.length; k++) { const gr = g.b[k] / B; M.mb[k] = 0.9 * M.mb[k] + 0.1 * gr; M.vb[k] = 0.999 * M.vb[k] + 0.001 * gr * gr; l.b[k] -= lr * (M.mb[k] / c1) / (Math.sqrt(M.vb[k] / c2) + 1e-8); } });
      work += B; if (work >= 1500) { work = 0; yield; }
    }
    const vl = loss(net, va.length ? va : tr);
    if (vl < best - 1e-4) { best = vl; bad = 0; bestW = net.L.map(l => ({ W: Float64Array.from(l.W), b: Float64Array.from(l.b) })); }
    else if (++bad >= 5) break;
  }
  if (bestW) net.L.forEach((l, i) => { l.W.set(bestW[i].W); l.b.set(bestW[i].b); });
  return best;
}
function loss(net, set) { let s = 0; for (const smp of set) { const p = forward(net, smp.x), q = smp.q || (smp.q = softTarget(smp.y)); for (let j = 0; j < SECT; j++) if (q[j] > 1e-6) s -= q[j] * Math.log(p[j] + 1e-12); } return set.length ? s / set.length : Infinity; }

// розподіл → курс: сектор з найбільшою ймовірністю разом із двома сусідніми
function headingOf(p) {
  let k = 0; for (let j = 1; j < SECT; j++) if (p[j] > p[k]) k = j;
  let sx = 0, sy = 0, mass = 0;
  for (let d = -1; d <= 1; d++) { const j = (k + d + SECT) % SECT; sx += p[j] * Math.sin(j * SW * R); sy += p[j] * Math.cos(j * SW * R); mass += p[j]; }
  return { brg: (Math.atan2(sx, sy) / R + 360) % 360, conf: mass };
}

// ---------- Навчальні приклади з журналу цілей ----------
// Кожен приклад: тип, до 3 точок історії, куди ціль справді полетіла далі (наступна точка з каналу).
// Ключ — за змістом (тип, місце, хвилина): той самий переліт, прочитаний удруге (після перезапуску, з дзеркала), не дублюється.
function samplesFrom(events) {
  const out = {};
  for (const e of events) {
    if (!e || !e.pts || e.pts.length < 2 || e.scatter || e.nopos || e.video || !LEARNS(e.type)) continue;
    const g = GROUP(e.type), [hop, gap] = HOP[g];
    const ps = e.pts.filter(p => p && isFinite(p.lat) && isFinite(p.lon) && isFinite(p.t) && !COARSE.has(p.acc)).sort((a, b) => a.t - b.t);
    for (let i = 0; i + 1 < ps.length; i++) {
      const a = ps[i], b = ps[i + 1], d = km(a, b), dt = (b.t - a.t) / 60000;
      if (d < 0.3 || d > hop || dt < 0 || dt > gap) continue;
      const h = [a];
      for (let j = i - 1; j >= 0 && h.length < 3; j--) { const q = ps[j], n = h[0]; if ((n.t - q.t) / 60000 > gap || km(q, n) > hop) break; if (km(q, n) < 0.1) continue; h.unshift(q); }
      const key = e.type + '|' + a.label + '|' + Math.round(a.t / 60000) + '>' + b.label + '|' + Math.round(b.t / 60000);
      out[key] = { ty: e.type, h: h.map(p => [+p.lat.toFixed(5), +p.lon.toFixed(5), p.t]), y: [+b.lat.toFixed(5), +b.lon.toFixed(5)], t: a.t };
    }
  }
  return out;
}
const histOf = s => s.h.map(([lat, lon, t]) => ({ lat, lon, t }));
// стабільний поділ на навчальні й відкладені (перевірочні) приклади — за ключем, щоб від навчання до навчання не змішувалось
const isVal = key => { let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 5) === 0; };

const MIN_TRAIN = 60, MIN_VAL = 20, CONF_MIN = 0.4, CELL = 0.05;
const cellKey = (g, lat, lon) => g + ':' + Math.floor(lat / CELL) + ':' + Math.floor(lon / CELL);

// Навчити модель на прикладах {ключ: приклад}. Повертає модель із перевіркою якості або null, якщо даних замало.
function* trainModelSteps(samples, box, o = {}) {
  const keys = Object.keys(samples).sort((a, b) => samples[b].t - samples[a].t).slice(0, o.max || 8000);
  const tr = [], va = [];
  for (const k of keys) { const s = samples[k], h = histOf(s), c = h[h.length - 1], y = { lat: s.y[0], lon: s.y[1] };
    const smp = { x: features(s.ty, h, box), y: sectorOf(brg(c, y)), b: brg(c, y), ty: s.ty, h, c }; (isVal(k) ? va : tr).push(smp); }
  const stat = { n: keys.length, nTrain: tr.length, nVal: va.length, at: Date.now() };
  if (tr.length < MIN_TRAIN) return { net: null, trusted: false, stat: { ...stat, why: 'замало підтверджених перельотів: ' + keys.length + ' з ' + Math.round(MIN_TRAIN * 1.25) } };
  const net = newNet(o.seed || 7);
  yield* trainSteps(net, tr, va, o);
  // перевірка на відкладених: середня похибка напрямку мережі проти «летить далі тим самим курсом»
  let eNN = 0, eKin = 0, hitNN = 0, hitKin = 0;
  for (const s of va) {
    const hd = headingOf(forward(net, s.x)).brg, p = s.h[s.h.length - 2];
    const kin = p && km(p, s.c) > 0.1 ? brg(p, s.c) : null;
    const a = angD(hd, s.b), k2 = kin == null ? 90 : angD(kin, s.b);   // без попередньої точки «курсу» немає — у середньому 90° похибки
    eNN += a; eKin += k2; if (a <= 34) hitNN++; if (kin != null && k2 <= 34) hitKin++;
  }
  const n = va.length || 1;
  Object.assign(stat, { errNN: +(eNN / n).toFixed(1), errKin: +(eKin / n).toFixed(1), hitNN: Math.round(hitNN / n * 100), hitKin: Math.round(hitKin / n * 100) });
  const trusted = va.length >= MIN_VAL && stat.errNN < stat.errKin - 2;
  if (!trusted) stat.why = va.length < MIN_VAL ? 'замало перельотів для перевірки: ' + va.length + ' з ' + MIN_VAL : 'на перевірці мережа не краща за «далі тим самим курсом»';
  const dens = {};   // скільки навчальних перельотів кожного типу поруч (клітинки ~5 км) — для чесної впевненості
  for (const s of tr.concat(va)) { const k = cellKey(GROUP(s.ty), s.c.lat, s.c.lon); dens[k] = (dens[k] || 0) + 1; }
  return { net, trusted, stat, dens, box };
}
function trainModel(samples, box, o) { const it = trainModelSteps(samples, box, o); let r; do r = it.next(); while (!r.done); return r.value; }
async function trainModelAsync(samples, box, o) { const it = trainModelSteps(samples, box, o); let r; do { r = it.next(); if (!r.done) await new Promise(res => setImmediate(res)); } while (!r.done); return r.value; }

function nearCount(model, ty, p) { const g = GROUP(ty), la = Math.floor(p.lat / CELL), lo = Math.floor(p.lon / CELL); let n = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += model.dens[g + ':' + (la + i) + ':' + (lo + j)] || 0; return n; }
// Один крок: куди далі з цієї історії. Впевненість урізана, якщо поруч мало навчальних прикладів.
function predictOne(model, ty, hist) {
  const p = forward(model.net, features(ty, hist, model.box)), h = headingOf(p), n = nearCount(model, ty, hist[hist.length - 1]);
  return { brg: h.brg, conf: h.conf * Math.min(1, n / 8), raw: h.conf, near: n, p };
}
// Шлях попереднього курсу: кілька кроків, кожен наступний — з урахуванням попереднього, доки впевненість достатня і не вийшли за межу.
const STEP = { 0: 2.5, 1: 0.6, 2: 1.2 }, MAXKM = { 0: 10, 1: 2.5, 2: 4 }, VTYP = { 0: 165, 1: 55, 2: 80 };
function courseOf(model, ty, pts, o = {}) {
  if (!model || !model.net || !model.trusted || !pts || !pts.length) return null;
  const g = GROUP(ty), last = pts[pts.length - 1];
  if (COARSE.has(last.acc)) return null;   // місце відоме лише як громада чи місто — курс від нього не будуємо
  const hist = []; for (let i = pts.length - 1; i >= 0 && hist.length < 3; i--) { const q = pts[i]; if (COARSE.has(q.acc)) break; if (hist.length && km(q, hist[0]) < 0.1) continue; hist.unshift({ lat: q.lat, lon: q.lon, t: q.t }); }
  const step = o.step || STEP[g], maxKm = o.maxKm || MAXKM[g], minConf = o.minConf || CONF_MIN;
  const path = [[+last.lat.toFixed(5), +last.lon.toFixed(5)]]; let h = hist.slice(), cur = h[h.length - 1], first = null, conf = 1;
  for (let s = step; s <= maxKm + 1e-9; s += step) {
    const r = predictOne(model, ty, h); if (r.conf < minConf) break;
    if (!first) first = r; conf = Math.min(conf, r.conf);
    const np = dest(cur, r.brg, step); np.t = cur.t + step / VTYP[g] * 3600e3;
    path.push([+np.lat.toFixed(5), +np.lon.toFixed(5)]); h = h.concat([np]).slice(-3); cur = np;
  }
  if (path.length < 2) return null;
  return { src: 'nn', path, conf: +first.conf.toFixed(2), confEnd: +conf.toFixed(2), brg: Math.round(first.brg), near: first.near, at: last.t };
}

module.exports = { features, samplesFrom, trainModel, trainModelAsync, courseOf, predictOne, headingOf, sectorOf, GROUP, LEARNS, MIN_TRAIN, CONF_MIN, km, brg, dest, angD };
